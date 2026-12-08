import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import dotenv from 'dotenv';
import { randomUUID } from 'crypto';
import { authRoutes } from './routes/auth.routes.js';
import { adminRoutes } from './routes/admin.routes.js';
import { clientesRoutes } from './routes/clientes.routes.js';
import { veiculosRoutes } from './routes/veiculos.routes.js';
import { atendimentosRoutes } from './routes/atendimentos.routes.js';
import { orcamentosRoutes } from './routes/orcamentos.routes.js';
import { produtosRoutes } from './routes/produtos.routes.js';
import { osRoutes } from './routes/os.routes.js';
import { inspecoesRoutes } from './routes/inspecoes.routes.js';
import { financeiroRoutes } from './routes/financeiro.routes.js';
import { complementosRoutes } from './routes/complementos.routes.js';
import { comprasRoutes } from './routes/compras.routes.js';
import { vendasBalcaoRoutes } from './routes/vendas-balcao.routes.js';
import { PerfilAcesso, PermissaoAcesso } from '@vortex/shared';
import { prisma } from './prisma.js';

dotenv.config();

const app = Fastify({
  logger: process.env.NODE_ENV === 'development',
  bodyLimit: 25 * 1024 * 1024, // 25MB para suportar upload de fotos em todo o atendimento
});

async function garantirSchemaAtualizado() {
  const comandosSql = [
    `ALTER TABLE empresas ADD COLUMN IF NOT EXISTS plano_assinatura TEXT NOT NULL DEFAULT 'BASICO'`,
    `ALTER TABLE empresas ADD COLUMN IF NOT EXISTS com_fotos BOOLEAN NOT NULL DEFAULT true`,
    `UPDATE empresas SET com_fotos = true WHERE com_fotos = false`,
    `ALTER TABLE empresas ADD COLUMN IF NOT EXISTS logo_url TEXT`,
    `ALTER TABLE empresas ADD COLUMN IF NOT EXISTS email TEXT`,
    `ALTER TABLE empresas ADD COLUMN IF NOT EXISTS endereco TEXT`,
    `ALTER TABLE empresas ADD COLUMN IF NOT EXISTS inscricao_estadual TEXT`,
    `ALTER TABLE empresas ADD COLUMN IF NOT EXISTS evolution_api_url TEXT`,
    `ALTER TABLE empresas ADD COLUMN IF NOT EXISTS evolution_api_key TEXT`,
    `ALTER TABLE empresas ADD COLUMN IF NOT EXISTS evolution_instance TEXT`,
    `ALTER TABLE versoes_orcamento ADD COLUMN IF NOT EXISTS desconto_servicos_tipo TEXT NOT NULL DEFAULT 'VALOR'`,
    `ALTER TABLE versoes_orcamento ADD COLUMN IF NOT EXISTS desconto_servicos_valor NUMERIC(12, 2) NOT NULL DEFAULT 0.0`,
    `ALTER TABLE versoes_orcamento ADD COLUMN IF NOT EXISTS desconto_pecas_tipo TEXT NOT NULL DEFAULT 'VALOR'`,
    `ALTER TABLE versoes_orcamento ADD COLUMN IF NOT EXISTS desconto_pecas_valor NUMERIC(12, 2) NOT NULL DEFAULT 0.0`,
    `ALTER TABLE versoes_orcamento ADD COLUMN IF NOT EXISTS forma_pagamento TEXT`,
    `ALTER TABLE versoes_orcamento ADD COLUMN IF NOT EXISTS numero_parcelas INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE versoes_orcamento ADD COLUMN IF NOT EXISTS parcelas_pagamento JSONB`,
    `CREATE TABLE IF NOT EXISTS servicos_catalogo (
      id TEXT PRIMARY KEY,
      empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
      codigo TEXT NOT NULL,
      nome TEXT NOT NULL,
      categoria TEXT NOT NULL DEFAULT 'MECANICA_GERAL',
      valor_sugerido NUMERIC(12, 2) NOT NULL DEFAULT 0.0,
      tempo_estimado_minutos INTEGER NOT NULL DEFAULT 30,
      descricao_padrao TEXT,
      ativo BOOLEAN NOT NULL DEFAULT true,
      criado_em TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      atualizado_em TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (empresa_id, codigo)
    )`,
    `CREATE INDEX IF NOT EXISTS servicos_catalogo_empresa_id_categoria_idx ON servicos_catalogo(empresa_id, categoria)`,
    `CREATE TABLE IF NOT EXISTS fotos_os (
      id TEXT PRIMARY KEY,
      empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
      atendimento_id TEXT REFERENCES atendimentos(id) ON DELETE CASCADE,
      ordem_servico_id TEXT REFERENCES ordens_servico(id) ON DELETE CASCADE,
      etapa TEXT NOT NULL DEFAULT 'ANTES',
      legenda TEXT NOT NULL,
      url TEXT NOT NULL,
      criado_em TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `ALTER TABLE fotos_os ADD COLUMN IF NOT EXISTS atendimento_id TEXT REFERENCES atendimentos(id) ON DELETE CASCADE`,
    `ALTER TABLE fotos_os ALTER COLUMN ordem_servico_id DROP NOT NULL`,
    `CREATE INDEX IF NOT EXISTS fotos_os_empresa_id_ordem_servico_id_idx ON fotos_os(empresa_id, ordem_servico_id)`,
    `CREATE INDEX IF NOT EXISTS fotos_os_empresa_id_atendimento_id_idx ON fotos_os(empresa_id, atendimento_id)`,
    `UPDATE fotos_os f SET atendimento_id = os.atendimento_id FROM ordens_servico os WHERE f.ordem_servico_id = os.id AND f.atendimento_id IS NULL`,
    `ALTER TABLE vinculos_usuario_empresa ADD COLUMN IF NOT EXISTS percentual_comissao NUMERIC(5, 2) NOT NULL DEFAULT 0.0`,
    `ALTER TABLE atendimentos ADD COLUMN IF NOT EXISTS assinatura_entrada_base64 TEXT`,
    `ALTER TABLE entregas_veiculo ADD COLUMN IF NOT EXISTS assinatura_entrega_base64 TEXT`,
    `CREATE TABLE IF NOT EXISTS despesas_pagar (
      id TEXT PRIMARY KEY,
      empresa_id TEXT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
      numero_sequencial INTEGER NOT NULL,
      codigo_formatado TEXT NOT NULL,
      descricao TEXT NOT NULL,
      categoria TEXT NOT NULL DEFAULT 'OUTROS',
      fornecedor_nome TEXT,
      valor NUMERIC(12, 2) NOT NULL,
      data_vencimento TIMESTAMP(3) NOT NULL,
      data_pagamento TIMESTAMP(3),
      status TEXT NOT NULL DEFAULT 'PENDENTE',
      meio_pagamento TEXT,
      recorrente BOOLEAN NOT NULL DEFAULT false,
      observacoes TEXT,
      usuario_id TEXT NOT NULL REFERENCES usuarios(id),
      criado_em TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      atualizado_em TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (empresa_id, numero_sequencial)
    )`,
    `CREATE INDEX IF NOT EXISTS despesas_pagar_empresa_id_status_idx ON despesas_pagar(empresa_id, status)`,
    `CREATE INDEX IF NOT EXISTS despesas_pagar_empresa_id_data_vencimento_idx ON despesas_pagar(empresa_id, data_vencimento)`,
    `UPDATE usuarios SET super_admin = true WHERE email = 'admin@vortexauto.com.br'`,
  ];

  for (const sql of comandosSql) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (err) {
      console.warn('⚠️ [Schema Sync] Aviso ao executar comando DDL:', err);
    }
  }

  // Garantir matriz de permissões RBAC para todos os perfis operacionais (GESTOR, RECEPCAO, TECNICO, INSPETOR, FINANCEIRO)
  try {
    const mapaPermissoesPorPerfil: Record<string, PermissaoAcesso[]> = {
      [PerfilAcesso.GESTOR]: Object.values(PermissaoAcesso),
      [PerfilAcesso.RECEPCAO]: [
        PermissaoAcesso.CLIENTE_GERENCIAR,
        PermissaoAcesso.VEICULO_GERENCIAR,
        PermissaoAcesso.ATENDIMENTO_ABRIR,
        PermissaoAcesso.ATENDIMENTO_EDITAR,
        PermissaoAcesso.ORCAMENTO_CRIAR,
        PermissaoAcesso.ORCAMENTO_APRESENTAR,
        PermissaoAcesso.ORCAMENTO_DECIDIR,
        PermissaoAcesso.OS_INICIAR,
        PermissaoAcesso.ENTREGA_LIBERAR,
        PermissaoAcesso.COBRANCA_GERAR,
        PermissaoAcesso.RECEBIMENTO_REGISTRAR,
      ],
      [PerfilAcesso.TECNICO]: [
        PermissaoAcesso.DIAGNOSTICO_REGISTRAR,
        PermissaoAcesso.ORCAMENTO_CRIAR,
        PermissaoAcesso.OS_INICIAR,
        PermissaoAcesso.OS_EXECUTAR,
        PermissaoAcesso.OS_CONCLUIR,
        PermissaoAcesso.ESTOQUE_RESERVAR,
        PermissaoAcesso.ESTOQUE_CONSUMIR,
      ],
      [PerfilAcesso.INSPETOR]: [
        PermissaoAcesso.DIAGNOSTICO_REGISTRAR,
        PermissaoAcesso.OS_EXECUTAR,
        PermissaoAcesso.OS_CONCLUIR,
        PermissaoAcesso.INSPECAO_EXECUTAR,
        PermissaoAcesso.ENTREGA_LIBERAR,
      ],
      [PerfilAcesso.FINANCEIRO]: [
        PermissaoAcesso.CLIENTE_GERENCIAR,
        PermissaoAcesso.ORCAMENTO_APRESENTAR,
        PermissaoAcesso.ORCAMENTO_DECIDIR,
        PermissaoAcesso.COBRANCA_GERAR,
        PermissaoAcesso.RECEBIMENTO_REGISTRAR,
        PermissaoAcesso.RECEBIMENTO_ESTORNAR,
        PermissaoAcesso.ENTREGA_LIBERAR,
        PermissaoAcesso.RELATORIOS_VISUALIZAR,
      ],
    };

    const [perfisDb, permissoesDb] = await Promise.all([
      prisma.perfil.findMany(),
      prisma.permissao.findMany(),
    ]);

    const perfilByCod = new Map(perfisDb.map((p) => [p.codigo, p.id]));
    const permByCod = new Map(permissoesDb.map((p) => [p.codigo, p.id]));

    for (const [codigoPerfil, listaPerms] of Object.entries(mapaPermissoesPorPerfil)) {
      const perfilId = perfilByCod.get(codigoPerfil);
      if (!perfilId) continue;

      for (const codPerm of listaPerms) {
        const permissaoId = permByCod.get(codPerm);
        if (!permissaoId) continue;

        await prisma.perfilPermissao.upsert({
          where: { perfilId_permissaoId: { perfilId, permissaoId } },
          update: {},
          create: { perfilId, permissaoId },
        });
      }
    }
  } catch (err) {
    console.warn('⚠️ [RBAC Sync] Aviso ao sincronizar permissões dos perfis:', err);
  }
}

// Registrar CORS
await app.register(cors, {
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
});

// Registrar JWT
await app.register(jwt, {
  secret: process.env.JWT_SECRET || 'vortex_auto_default_dev_secret_key_2026',
});

// Hardening de Segurança (DOC-006): Proteção contra brute-force e cabeçalhos HTTP
await app.register(helmet, {
  contentSecurityPolicy: false,
});

await app.register(rateLimit, {
  max: 1000,
  timeWindow: '1 minute',
});

// Hook para gerar ID de correlação para rastreabilidade (DOC-006, DOC-013)
app.addHook('onRequest', async (request, reply) => {
  const correlacaoId = (request.headers['x-correlation-id'] as string) || randomUUID();
  request.correlacaoId = correlacaoId;
  reply.header('x-correlation-id', correlacaoId);
});

// Health check
app.get('/api/health', async () => {
  return {
    status: 'online',
    aplicacao: 'Vortex Auto API',
    versao: '1.0.0',
    ambiente: process.env.NODE_ENV || 'production',
    timestamp: new Date().toISOString(),
  };
});

// Registrar Módulos de Rotas
await app.register(authRoutes, { prefix: '/api/auth' });
await app.register(adminRoutes, { prefix: '/api/admin' });
await app.register(clientesRoutes, { prefix: '/api/clientes' });
await app.register(veiculosRoutes, { prefix: '/api/veiculos' });
await app.register(atendimentosRoutes, { prefix: '/api/atendimentos' });
await app.register(orcamentosRoutes, { prefix: '/api' });
await app.register(produtosRoutes, { prefix: '/api/produtos' });
await app.register(osRoutes, { prefix: '/api/os' });
await app.register(inspecoesRoutes, { prefix: '/api' });
await app.register(financeiroRoutes, { prefix: '/api' });
await app.register(complementosRoutes, { prefix: '/api' });
await app.register(comprasRoutes, { prefix: '/api/compras' });
await app.register(vendasBalcaoRoutes, { prefix: '/api/vendas-balcao' });

// Inicialização do Servidor
const PORT = Number(process.env.PORT) || 3333;
const HOST = process.env.HOST || '0.0.0.0';

try {
  await garantirSchemaAtualizado();
  await app.listen({ port: PORT, host: HOST });
  console.log(`🚀 [Vortex Auto API] Servidor rodando em http://localhost:${PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
