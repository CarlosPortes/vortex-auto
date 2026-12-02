import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../prisma.js';
import { ITenantContext, PerfilAcesso, PermissaoAcesso } from '@vortex/shared';

declare module 'fastify' {
  interface FastifyRequest {
    tenant?: ITenantContext;
    correlacaoId?: string;
  }
}

export async function tenantMiddleware(request: FastifyRequest, reply: FastifyReply) {
  const user = request.user as { usuarioId?: string; empresaId?: string; unidadeId?: string } | undefined;

  if (!user || !user.usuarioId) {
    return reply.status(401).send({
      sucesso: false,
      mensagem: 'Sessão inválida ou não autenticada',
    });
  }

  // Obter empresaId e unidadeId do token ou dos headers
  const empresaId = user.empresaId || (request.headers['x-empresa-id'] as string | undefined);
  const unidadeId = user.unidadeId || (request.headers['x-unidade-id'] as string | undefined);

  if (!empresaId) {
    return reply.status(400).send({
      sucesso: false,
      mensagem: 'Contexto de empresa não selecionado. Selecione a empresa ativa para prosseguir.',
    });
  }

  // Validação estrita no banco com defesa em profundidade (DOC-006, DOC-012)
  let vinculo = await prisma.vinculoUsuarioEmpresa.findUnique({
    where: {
      usuarioId_empresaId: {
        usuarioId: user.usuarioId,
        empresaId,
      },
    },
    include: {
      empresa: true,
      unidade: true,
      usuario: true,
      perfis: {
        include: {
          perfil: {
            include: {
              permissoes: {
                include: {
                  permissao: true,
                },
              },
            },
          },
        },
      },
    },
  });

  // Se não houver vínculo direto, verificar se o usuário autenticado é SuperAdmin da plataforma SaaS
  if (!vinculo) {
    const usuarioAutenticado = await prisma.usuario.findUnique({
      where: { id: user.usuarioId },
    });

    if (usuarioAutenticado && usuarioAutenticado.ativo && usuarioAutenticado.superAdmin) {
      const empresaAlvo = await prisma.empresa.findUnique({
        where: { id: empresaId },
        include: { unidades: { where: { ativo: true } } },
      });

      if (empresaAlvo && empresaAlvo.unidades.length > 0) {
        const unidadeAlvo =
          empresaAlvo.unidades.find((u) => u.id === unidadeId) ||
          empresaAlvo.unidades.find((u) => u.principal) ||
          empresaAlvo.unidades[0];

        // Cria ou garante vínculo administrativo de suporte para o SuperAdmin
        const novoVinculo = await prisma.vinculoUsuarioEmpresa.upsert({
          where: {
            usuarioId_empresaId: {
              usuarioId: usuarioAutenticado.id,
              empresaId: empresaAlvo.id,
            },
          },
          update: { ativo: true, unidadeId: unidadeAlvo.id },
          create: {
            usuarioId: usuarioAutenticado.id,
            empresaId: empresaAlvo.id,
            unidadeId: unidadeAlvo.id,
            ativo: true,
            alcadaDesconto: 100.0,
          },
        });

        const perfilAdmin = await prisma.perfil.findUnique({
          where: { codigo: PerfilAcesso.ADMIN_GERAL },
        });
        if (perfilAdmin) {
          await prisma.vinculoPerfil.upsert({
            where: {
              vinculoId_perfilId: {
                vinculoId: novoVinculo.id,
                perfilId: perfilAdmin.id,
              },
            },
            update: {},
            create: {
              vinculoId: novoVinculo.id,
              perfilId: perfilAdmin.id,
            },
          });
        }

        vinculo = await prisma.vinculoUsuarioEmpresa.findUnique({
          where: { id: novoVinculo.id },
          include: {
            empresa: true,
            unidade: true,
            usuario: true,
            perfis: {
              include: {
                perfil: {
                  include: {
                    permissoes: {
                      include: {
                        permissao: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });
      }
    }
  }

  if (!vinculo || !vinculo.ativo || (!vinculo.empresa.ativo && !vinculo.usuario.superAdmin)) {
    return reply.status(403).send({
      sucesso: false,
      mensagem: 'Acesso negado: vínculo inativo ou não autorizado para esta empresa.',
    });
  }

  // Validar se a unidade pertence à empresa
  const targetUnidadeId = unidadeId || vinculo.unidadeId;
  const unidadeValida = await prisma.unidade.findFirst({
    where: {
      id: targetUnidadeId,
      empresaId,
      ativo: true,
    },
  });

  if (!unidadeValida) {
    return reply.status(400).send({
      sucesso: false,
      mensagem: 'Unidade operacional informada inválida ou inativa.',
    });
  }

  // Mapear perfis e permissões acumuladas
  const perfis = vinculo.perfis.map((vp) => vp.perfil.codigo as PerfilAcesso);
  const permissoesSet = new Set<PermissaoAcesso>();

  for (const vp of vinculo.perfis) {
    for (const pp of vp.perfil.permissoes) {
      permissoesSet.add(pp.permissao.codigo as PermissaoAcesso);
    }
  }

  const planoRaw = (vinculo.empresa as any).planoAssinatura || 'BASICO';
  const planoAssinatura = (
    ['BASICO', 'INTERMEDIARIO', 'AVANCADO'].includes(planoRaw) ? planoRaw : 'BASICO'
  ) as 'BASICO' | 'INTERMEDIARIO' | 'AVANCADO';

  request.tenant = {
    empresaId,
    unidadeId: unidadeValida.id,
    usuarioId: vinculo.usuarioId,
    vinculoId: vinculo.id,
    perfis,
    permissoes: Array.from(permissoesSet),
    nomeUsuario: vinculo.usuario.nome,
    emailUsuario: vinculo.usuario.email,
    razaoSocialEmpresa: vinculo.empresa.razaoSocial,
    logoUrl: (vinculo.empresa as any).logoUrl || null,
    superAdmin: Boolean(vinculo.usuario.superAdmin),
    planoAssinatura,
    comFotos: true, // Fotos habilitadas em todos os planos da plataforma
  };
}

/**
 * Guarda de Permissão Granular (HU-004 e DOC-005)
 */
export function exigirPermissao(permissaoNecessaria: PermissaoAcesso) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.tenant) {
      return reply.status(401).send({ sucesso: false, mensagem: 'Contexto de tenant ausente' });
    }

    const { permissoes, perfis } = request.tenant;

    // Administrador geral tem permissão total
    if (perfis.includes(PerfilAcesso.ADMIN_GERAL)) {
      return;
    }

    if (!permissoes.includes(permissaoNecessaria)) {
      return reply.status(403).send({
        sucesso: false,
        mensagem: `Ação não permitida. Exige a permissão: ${permissaoNecessaria}`,
      });
    }
  };
}
