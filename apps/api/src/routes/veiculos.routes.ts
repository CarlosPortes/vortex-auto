import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../prisma.js';
import { CriarVeiculoSchema, PermissaoAcesso, TipoOperacaoAuditoria } from '@vortex/shared';
import { tenantMiddleware, exigirPermissao } from '../middlewares/tenant.middleware.js';
import { AuditoriaService } from '../services/auditoria.service.js';

export async function veiculosRoutes(app: FastifyInstance) {
  app.addHook('onRequest', async (req) => req.jwtVerify());
  app.addHook('onRequest', tenantMiddleware);

  /**
   * GET /api/veiculos/categorias
   */
  app.get('/categorias', async (_req, reply: FastifyReply) => {
    const categorias = await prisma.categoriaVeiculo.findMany({
      orderBy: { nome: 'asc' },
    });
    return reply.send({ sucesso: true, dados: categorias });
  });

  /**
   * GET /api/veiculos/consultar-placa/:placa
   * Valida formato (Antigo ou Mercosul) e verifica se o veículo já existe na base da oficina (auto-preenchimento instantâneo)
   */
  app.get('/consultar-placa/:placa', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const { placa } = request.params as { placa: string };
    const placaLimpa = (placa || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

    const regexAntiga = /^[A-Z]{3}[0-9]{4}$/;
    const regexMercosul = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;
    const padrao = regexMercosul.test(placaLimpa)
      ? 'MERCOSUL'
      : regexAntiga.test(placaLimpa)
      ? 'ANTIGA'
      : 'INVALIDO';

    const existente = await prisma.veiculo.findUnique({
      where: {
        empresaId_placa: {
          empresaId: tenant.empresaId,
          placa: placaLimpa,
        },
      },
      include: {
        categoria: true,
        clientes: {
          include: {
            cliente: { select: { id: true, nomeRazao: true, telefone: true, cpfCnpj: true } },
          },
        },
        atendimentos: {
          orderBy: { dataEntrada: 'desc' },
          take: 1,
          include: { medicao: true },
        },
      },
    });

    if (existente) {
      return reply.send({
        sucesso: true,
        encontradoLocal: true,
        padraoPlaca: padrao,
        dados: {
          id: existente.id,
          placa: existente.placa,
          marca: existente.marca,
          modelo: existente.modelo,
          anoFabricacao: existente.anoFabricacao,
          anoModelo: existente.anoModelo,
          cor: existente.cor,
          combustivel: existente.combustivel,
          categoriaCodigo: existente.categoria.codigo,
          proprietario: existente.clientes[0]?.cliente || null,
          ultimaQuilometragem: existente.atendimentos[0]?.medicao?.quilometragem || 0,
        },
      });
    }

    return reply.send({
      sucesso: true,
      encontradoLocal: false,
      padraoPlaca: padrao,
      placaFormatada: placaLimpa,
      mensagem:
        padrao === 'INVALIDO'
          ? 'Placa fora do padrão brasileiro (ABC1234 ou ABC1D23).'
          : `Placa válida (${padrao}). Utilize a consulta Tabela FIPE abaixo para preencher marca, modelo e ano.`,
    });
  });

  /**
   * Proxy leve da Tabela FIPE oficial (Parallelum API pública) para preenchimento ágil de Marca / Modelo / Ano
   */
  app.get('/fipe/:tipo/marcas', async (request: FastifyRequest, reply: FastifyReply) => {
    const { tipo } = request.params as { tipo: string };
    const tipoSeguro = ['carros', 'motos', 'caminhoes'].includes(tipo) ? tipo : 'carros';
    try {
      const resp = await fetch(`https://parallelum.com.br/fipe/api/v1/${tipoSeguro}/marcas`, {
        signal: AbortSignal.timeout(6000),
      });
      if (!resp.ok) throw new Error('FIPE indisponível');
      const dados = await resp.json();
      return reply.send({ sucesso: true, dados });
    } catch {
      return reply.send({ sucesso: false, dados: [], mensagem: 'Consulta FIPE temporariamente indisponível. Preencha manualmente.' });
    }
  });

  app.get('/fipe/:tipo/marcas/:marcaId/modelos', async (request: FastifyRequest, reply: FastifyReply) => {
    const { tipo, marcaId } = request.params as { tipo: string; marcaId: string };
    const tipoSeguro = ['carros', 'motos', 'caminhoes'].includes(tipo) ? tipo : 'carros';
    try {
      const resp = await fetch(
        `https://parallelum.com.br/fipe/api/v1/${tipoSeguro}/marcas/${encodeURIComponent(marcaId)}/modelos`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (!resp.ok) throw new Error('FIPE indisponível');
      const dados: any = await resp.json();
      return reply.send({ sucesso: true, dados: dados.modelos || [] });
    } catch {
      return reply.send({ sucesso: false, dados: [], mensagem: 'Não foi possível carregar modelos FIPE.' });
    }
  });

  app.get('/fipe/:tipo/marcas/:marcaId/modelos/:modeloId/anos', async (request: FastifyRequest, reply: FastifyReply) => {
    const { tipo, marcaId, modeloId } = request.params as { tipo: string; marcaId: string; modeloId: string };
    const tipoSeguro = ['carros', 'motos', 'caminhoes'].includes(tipo) ? tipo : 'carros';
    try {
      const resp = await fetch(
        `https://parallelum.com.br/fipe/api/v1/${tipoSeguro}/marcas/${encodeURIComponent(marcaId)}/modelos/${encodeURIComponent(modeloId)}/anos`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (!resp.ok) throw new Error('FIPE indisponível');
      const dados = await resp.json();
      return reply.send({ sucesso: true, dados });
    } catch {
      return reply.send({ sucesso: false, dados: [], mensagem: 'Não foi possível carregar anos FIPE.' });
    }
  });

  /**
   * GET /api/veiculos
   * Lista veículos cadastrados na oficina (HU-007)
   */
  app.get('/', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const { busca, clienteId } = request.query as { busca?: string; clienteId?: string };

    const where: any = {
      empresaId: tenant.empresaId,
      ativo: true,
    };

    if (clienteId) {
      where.clientes = { some: { clienteId } };
    }

    if (busca && busca.trim()) {
      const termo = busca.trim().toUpperCase();
      where.OR = [
        { placa: { contains: termo } },
        { marca: { contains: busca.trim(), mode: 'insensitive' } },
        { modelo: { contains: busca.trim(), mode: 'insensitive' } },
        { chassi: { contains: termo } },
      ];
    }

    const veiculos = await prisma.veiculo.findMany({
      where,
      include: {
        categoria: true,
        clientes: {
          include: {
            cliente: {
              select: { id: true, nomeRazao: true, telefone: true, cpfCnpj: true },
            },
          },
        },
      },
      orderBy: { modelo: 'asc' },
      take: 100,
    });

    return reply.send({
      sucesso: true,
      dados: veiculos.map((v) => ({
        id: v.id,
        placa: v.placa,
        chassi: v.chassi,
        marca: v.marca,
        modelo: v.modelo,
        anoFabricacao: v.anoFabricacao,
        anoModelo: v.anoModelo,
        cor: v.cor,
        combustivel: v.combustivel,
        categoria: v.categoria.nome,
        categoriaCodigo: v.categoria.codigo,
        proprietario: v.clientes[0]?.cliente
          ? {
              id: v.clientes[0].cliente.id,
              nome: v.clientes[0].cliente.nomeRazao,
              telefone: v.clientes[0].cliente.telefone,
            }
          : null,
      })),
    });
  });

  /**
   * POST /api/veiculos
   * Cadastro de Veículo e Vínculo com Cliente (HU-007)
   */
  app.post(
    '/',
    { preHandler: [exigirPermissao(PermissaoAcesso.VEICULO_GERENCIAR)] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const tenant = request.tenant!;
      const parseResult = CriarVeiculoSchema.safeParse(request.body);

      if (!parseResult.success) {
        return reply.status(400).send({
          sucesso: false,
          mensagem: 'Dados inválidos do veículo',
          erros: parseResult.error.errors.map((e) => ({ campo: e.path.join('.'), mensagem: e.message })),
        });
      }

      const data = parseResult.data;
      const placaFormatada = data.placa.trim().replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

      // Verificar unicidade da placa na empresa
      const existente = await prisma.veiculo.findUnique({
        where: {
          empresaId_placa: {
            empresaId: tenant.empresaId,
            placa: placaFormatada,
          },
        },
      });

      if (existente) {
        return reply.status(409).send({
          sucesso: false,
          mensagem: `O veículo com placa ${placaFormatada} já está cadastrado nesta oficina.`,
        });
      }

      // Validar cliente
      const cliente = await prisma.cliente.findFirst({
        where: { id: data.clienteId, empresaId: tenant.empresaId },
      });

      if (!cliente) {
        return reply.status(400).send({
          sucesso: false,
          mensagem: 'Cliente informado não encontrado ou não pertence a esta oficina.',
        });
      }

      // Buscar categoria (com fallback seguro para OUTRO para itens de bancada/ferramentas)
      let categoria = await prisma.categoriaVeiculo.findFirst({
        where: { codigo: data.categoriaCodigo },
      });

      if (!categoria) {
        categoria =
          (await prisma.categoriaVeiculo.findFirst({ where: { codigo: 'OUTRO' } })) ||
          (await prisma.categoriaVeiculo.findFirst());
      }

      if (!categoria) {
        return reply.status(400).send({
          sucesso: false,
          mensagem: 'Categoria de veículo inválida.',
        });
      }

      // Criar veículo e vincular ao cliente em transação
      const resultado = await prisma.$transaction(async (tx) => {
        const veiculo = await tx.veiculo.create({
          data: {
            empresaId: tenant.empresaId,
            placa: placaFormatada,
            chassi: data.chassi ? data.chassi.trim().toUpperCase() : null,
            marca: data.marca.trim(),
            modelo: data.modelo.trim(),
            anoFabricacao: data.anoFabricacao || null,
            anoModelo: data.anoModelo || null,
            cor: data.cor ? data.cor.trim() : null,
            combustivel: data.combustivel ? data.combustivel.trim() : null,
            categoriaId: categoria.id,
          },
        });

        const vinculo = await tx.vinculoClienteVeiculo.create({
          data: {
            empresaId: tenant.empresaId,
            clienteId: cliente.id,
            veiculoId: veiculo.id,
            papel: data.papel,
          },
        });

        return { veiculo, vinculo };
      });

      // Auditoria
      await AuditoriaService.registrar({
        empresaId: tenant.empresaId,
        unidadeId: tenant.unidadeId,
        usuarioId: tenant.usuarioId,
        operacao: TipoOperacaoAuditoria.CRIACAO,
        entidade: 'Veiculo',
        entidadeId: resultado.veiculo.id,
        detalhes: { placa: resultado.veiculo.placa, modelo: resultado.veiculo.modelo, clienteId: cliente.id },
        ipOrigem: request.ip,
        userAgent: request.headers['user-agent'],
      });

      return reply.status(201).send({
        sucesso: true,
        mensagem: 'Veículo cadastrado e vinculado com sucesso!',
        dados: resultado.veiculo,
      });
    }
  );

  /**
   * PUT /api/veiculos/:id
   * Atualizar dados do Veículo ou Equipamento/Ferramenta de Bancada
   */
  app.put(
    '/:id',
    { preHandler: [exigirPermissao(PermissaoAcesso.VEICULO_GERENCIAR)] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const tenant = request.tenant!;
      const { id } = request.params as { id: string };
      const body = request.body as {
        placa?: string;
        marca?: string;
        modelo?: string;
        anoFabricacao?: number | null;
        anoModelo?: number | null;
        cor?: string | null;
        combustivel?: string | null;
      };

      const veiculo = await prisma.veiculo.findFirst({
        where: { id, empresaId: tenant.empresaId },
      });

      if (!veiculo) {
        return reply.status(404).send({ sucesso: false, mensagem: 'Veículo/item não encontrado.' });
      }

      const placaFormatada = body.placa
        ? body.placa.trim().replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
        : veiculo.placa;

      const atualizado = await prisma.veiculo.update({
        where: { id: veiculo.id },
        data: {
          placa: placaFormatada,
          marca: body.marca ? body.marca.trim() : veiculo.marca,
          modelo: body.modelo ? body.modelo.trim() : veiculo.modelo,
          anoFabricacao: body.anoFabricacao !== undefined ? (body.anoFabricacao ? Number(body.anoFabricacao) : null) : veiculo.anoFabricacao,
          anoModelo: body.anoModelo !== undefined ? (body.anoModelo ? Number(body.anoModelo) : null) : veiculo.anoModelo,
          cor: body.cor !== undefined ? body.cor?.trim() || null : veiculo.cor,
          combustivel: body.combustivel !== undefined ? body.combustivel?.trim() || null : veiculo.combustivel,
        },
      });

      await AuditoriaService.registrar({
        empresaId: tenant.empresaId,
        unidadeId: tenant.unidadeId,
        usuarioId: tenant.usuarioId,
        operacao: TipoOperacaoAuditoria.ALTERACAO,
        entidade: 'Veiculo',
        entidadeId: atualizado.id,
        detalhes: { placa: atualizado.placa, modelo: atualizado.modelo },
        ipOrigem: request.ip,
        userAgent: request.headers['user-agent'],
      });

      return reply.send({
        sucesso: true,
        mensagem: 'Cadastro do veículo/item atualizado com sucesso!',
        dados: atualizado,
      });
    }
  );
}
