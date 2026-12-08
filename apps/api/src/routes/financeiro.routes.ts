import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../prisma.js';
import {
  GerarCobrancaSchema,
  RegistrarRecebimentoSchema,
  RegistrarEntregaSchema,
  PermissaoAcesso,
  StatusCobranca,
  StatusParcela,
  StatusAtendimento,
  TipoOperacaoAuditoria,
} from '@vortex/shared';
import { tenantMiddleware, exigirPermissao } from '../middlewares/tenant.middleware.js';
import { AuditoriaService } from '../services/auditoria.service.js';

export async function financeiroRoutes(app: FastifyInstance) {
  app.addHook('onRequest', async (req) => req.jwtVerify());
  app.addHook('onRequest', tenantMiddleware);

  /**
   * GET /api/cobrancas
   * Listar cobranças da empresa (HU-020)
   */
  app.get('/cobrancas', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const { status, q } = request.query as { status?: string; q?: string };

    const where: any = {
      empresaId: tenant.empresaId,
    };

    if (status) {
      where.status = status;
    }

    if (q) {
      where.OR = [
        { codigoFormatado: { contains: q, mode: 'insensitive' } },
        { atendimento: { codigoFormatado: { contains: q, mode: 'insensitive' } } },
        { atendimento: { cliente: { nomeRazao: { contains: q, mode: 'insensitive' } } } },
        { atendimento: { veiculo: { placa: { contains: q, mode: 'insensitive' } } } },
      ];
    }

    const cobrancas = await prisma.cobranca.findMany({
      where,
      include: {
        atendimento: {
          select: {
            id: true,
            codigoFormatado: true,
            status: true,
            cliente: { select: { id: true, nomeRazao: true, cpfCnpj: true, telefone: true } },
            veiculo: { select: { id: true, placa: true, modelo: true, marca: true } },
          },
        },
        parcelas: {
          orderBy: { numeroParcela: 'asc' },
        },
      },
      orderBy: { criadoEm: 'desc' },
    });

    const formatadas = cobrancas.map((c) => {
      const valorTotal = Number(c.valorTotal);
      const valorDesconto = Number(c.valorDesconto);
      const valorLiquido = Number(c.valorLiquido);
      const valorRecebido = Number(c.valorRecebido);
      const saldoDevedor = Math.max(0, valorLiquido - valorRecebido);

      return {
        id: c.id,
        codigoFormatado: c.codigoFormatado,
        status: c.status,
        valorTotal,
        valorDesconto,
        valorLiquido,
        valorRecebido,
        saldoDevedor,
        totalParcelas: c.parcelas.length,
        parcelasPagas: c.parcelas.filter((p) => p.status === 'PAGA').length,
        atendimento: c.atendimento,
        criadoEm: c.criadoEm,
      };
    });

    return reply.send({
      sucesso: true,
      total: formatadas.length,
      dados: formatadas,
    });
  });

  /**
   * GET /api/cobrancas/:id
   * Obter detalhes da cobrança com parcelas e recebimentos
   */
  app.get('/cobrancas/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const { id } = request.params as { id: string };

    const c = await prisma.cobranca.findFirst({
      where: { id, empresaId: tenant.empresaId },
      include: {
        atendimento: {
          include: {
            cliente: true,
            veiculo: true,
          },
        },
        parcelas: {
          orderBy: { numeroParcela: 'asc' },
        },
        recebimentos: {
          include: {
            usuario: { select: { id: true, nome: true } },
            aplicacoes: true,
          },
          orderBy: { dataHoraRecebimento: 'desc' },
        },
      },
    });

    if (!c) {
      return reply.status(404).send({ sucesso: false, mensagem: 'Cobrança não encontrada.' });
    }

    const valorLiquido = Number(c.valorLiquido);
    const valorRecebido = Number(c.valorRecebido);

    return reply.send({
      sucesso: true,
      dados: {
        id: c.id,
        codigoFormatado: c.codigoFormatado,
        status: c.status,
        valorTotal: Number(c.valorTotal),
        valorDesconto: Number(c.valorDesconto),
        valorLiquido,
        valorRecebido,
        saldoDevedor: Math.max(0, valorLiquido - valorRecebido),
        observacoes: c.observacoes,
        criadoEm: c.criadoEm,
        atendimento: c.atendimento,
        parcelas: c.parcelas.map((p) => ({
          id: p.id,
          numeroParcela: p.numeroParcela,
          valor: Number(p.valor),
          valorPago: Number(p.valorPago),
          saldoDevedor: Number(p.saldoDevedor),
          dataVencimento: p.dataVencimento,
          status: p.status,
        })),
        recebimentos: c.recebimentos.map((r) => ({
          id: r.id,
          codigoFormatado: r.codigoFormatado,
          valor: Number(r.valor),
          meioPagamento: r.meioPagamento,
          detalhes: r.detalhes,
          usuarioNome: r.usuario.nome,
          dataHoraRecebimento: r.dataHoraRecebimento,
          aplicacoes: r.aplicacoes.map((a) => ({
            id: a.id,
            parcelaId: a.parcelaId,
            valorAplicado: Number(a.valorAplicado),
          })),
        })),
      },
    });
  });

  /**
   * GET /api/atendimentos/:id/cobranca
   * Obter cobrança vinculada a um atendimento
   */
  app.get('/atendimentos/:id/cobranca', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const { id: atendimentoId } = request.params as { id: string };

    const c = await prisma.cobranca.findFirst({
      where: { atendimentoId, empresaId: tenant.empresaId },
      include: {
        parcelas: { orderBy: { numeroParcela: 'asc' } },
        recebimentos: { orderBy: { dataHoraRecebimento: 'desc' } },
      },
    });

    if (!c) {
      return reply.send({ sucesso: true, dados: null });
    }

    const valorLiquido = Number(c.valorLiquido);
    const valorRecebido = Number(c.valorRecebido);

    return reply.send({
      sucesso: true,
      dados: {
        id: c.id,
        codigoFormatado: c.codigoFormatado,
        status: c.status,
        valorTotal: Number(c.valorTotal),
        valorDesconto: Number(c.valorDesconto),
        valorLiquido,
        valorRecebido,
        saldoDevedor: Math.max(0, valorLiquido - valorRecebido),
        observacoes: c.observacoes,
        criadoEm: c.criadoEm,
        parcelas: c.parcelas.map((p) => ({
          id: p.id,
          numeroParcela: p.numeroParcela,
          valor: Number(p.valor),
          valorPago: Number(p.valorPago),
          saldoDevedor: Number(p.saldoDevedor),
          dataVencimento: p.dataVencimento,
          status: p.status,
        })),
        recebimentos: c.recebimentos.map((r) => ({
          id: r.id,
          codigoFormatado: r.codigoFormatado,
          valor: Number(r.valor),
          meioPagamento: r.meioPagamento,
          dataHoraRecebimento: r.dataHoraRecebimento,
        })),
      },
    });
  });

  /**
   * POST /api/atendimentos/:id/cobranca
   * Gerar Cobrança e Parcelamento para o Atendimento (HU-020)
   */
  app.post(
    '/atendimentos/:id/cobranca',
    { preHandler: [exigirPermissao(PermissaoAcesso.COBRANCA_GERAR)] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const tenant = request.tenant!;
      const { id: atendimentoId } = request.params as { id: string };

      const parseResult = GerarCobrancaSchema.safeParse({
        ...request.body as any,
        atendimentoId,
      });

      if (!parseResult.success) {
        return reply.status(400).send({
          sucesso: false,
          mensagem: 'Dados inválidos da cobrança',
          erros: parseResult.error.errors.map((e) => ({
            campo: e.path.join('.'),
            mensagem: e.message,
          })),
        });
      }

      const { numeroParcelas, primeiroVencimentoDias, observacoes } = parseResult.data;
      const valorManualBody = Number((request.body as any)?.valorManual || 0);
      const valorDescontoBody = Number((request.body as any)?.valorDesconto || 0);

      // 1. Validar atendimento
      const atendimento = await prisma.atendimento.findFirst({
        where: { id: atendimentoId, empresaId: tenant.empresaId },
        include: {
          cobranca: true,
          orcamento: {
            include: {
              versoes: {
                orderBy: { numeroVersao: 'desc' },
                take: 1,
              },
            },
          },
        },
      });

      if (!atendimento) {
        return reply.status(404).send({ sucesso: false, mensagem: 'Atendimento não encontrado.' });
      }

      if (atendimento.cobranca) {
        // Se a cobrança existente ainda não teve nenhum valor recebido, permite recalcular/atualizar os valores
        if (Number(atendimento.cobranca.valorRecebido) === 0) {
          await prisma.cobranca.delete({ where: { id: atendimento.cobranca.id } });
        } else {
          return reply.status(400).send({
            sucesso: false,
            mensagem: `A cobrança (${atendimento.cobranca.codigoFormatado}) já possui recebimentos registrados e não pode ser substituída.`,
          });
        }
      }

      const versaoOrcamento = atendimento.orcamento?.versoes[0];
      if (!versaoOrcamento && valorManualBody <= 0) {
        return reply.status(400).send({
          sucesso: false,
          mensagem: 'Informe o valor dos serviços na Ordem de Serviço ou aprove um orçamento antes de gerar a cobrança.',
        });
      }

      const valorOrcamentoTotal = versaoOrcamento
        ? Number(versaoOrcamento.valorTotalPecas) + Number(versaoOrcamento.valorTotalServicos)
        : 0;
      const valorTotal = valorManualBody > 0 ? valorManualBody : valorOrcamentoTotal;
      const valorDesconto =
        valorDescontoBody > 0
          ? valorDescontoBody
          : versaoOrcamento
            ? Number(versaoOrcamento.valorDescontoGeral)
            : 0;
      const valorLiquido =
        valorManualBody > 0
          ? Math.max(0, valorManualBody - valorDescontoBody)
          : Math.max(0, Number(versaoOrcamento?.valorTotalFinal || 0) - valorDescontoBody);

      if (valorLiquido <= 0) {
        return reply.status(400).send({
          sucesso: false,
          mensagem: 'Valor final do atendimento deve ser superior a zero para emissão de cobrança.',
        });
      }

      const anoAtual = new Date().getFullYear();

      const resultado = await prisma.$transaction(async (tx) => {
        // Gerar sequencial atômico de cobrança
        const ultimaCobranca = await tx.cobranca.findFirst({
          where: { empresaId: tenant.empresaId },
          orderBy: { numeroSequencial: 'desc' },
          select: { numeroSequencial: true },
        });

        const proximoNumero = (ultimaCobranca?.numeroSequencial ?? 0) + 1;
        const codigoFormatado = `COB-${anoAtual}-${String(proximoNumero).padStart(4, '0')}`;

        const cobranca = await tx.cobranca.create({
          data: {
            empresaId: tenant.empresaId,
            atendimentoId,
            codigoFormatado,
            numeroSequencial: proximoNumero,
            valorTotal,
            valorDesconto,
            valorLiquido,
            valorRecebido: 0,
            status: StatusCobranca.PENDENTE,
            observacoes,
          },
        });

        // Gerar parcelas
        const valorParcelaBase = Math.floor((valorLiquido / numeroParcelas) * 100) / 100;
        let diferencaCentavos = Math.round((valorLiquido - valorParcelaBase * numeroParcelas) * 100) / 100;

        const agora = new Date();
        const dataBase = new Date(agora);
        dataBase.setDate(dataBase.getDate() + primeiroVencimentoDias);

        for (let i = 1; i <= numeroParcelas; i++) {
          let valorDaParcela = valorParcelaBase;
          if (i === 1 && diferencaCentavos > 0) {
            valorDaParcela += diferencaCentavos; // Ajuste no primeiro vencimento
          }

          const vencimento = new Date(dataBase);
          vencimento.setDate(vencimento.getDate() + (i - 1) * 30);

          await tx.parcelaCobranca.create({
            data: {
              empresaId: tenant.empresaId,
              cobrancaId: cobranca.id,
              numeroParcela: i,
              valor: valorDaParcela,
              valorPago: 0,
              saldoDevedor: valorDaParcela,
              dataVencimento: vencimento,
              status: StatusParcela.PENDENTE,
            },
          });
        }

        return cobranca;
      });

      await AuditoriaService.registrar({
        empresaId: tenant.empresaId,
        usuarioId: tenant.usuarioId,
        operacao: TipoOperacaoAuditoria.CRIACAO,
        entidade: 'Cobranca',
        entidadeId: resultado.id,
        detalhes: {
          codigoFormatado: resultado.codigoFormatado,
          atendimentoId,
          valorLiquido,
          numeroParcelas,
        },
      });

      return reply.status(201).send({
        sucesso: true,
        mensagem: `Cobrança ${resultado.codigoFormatado} gerada com sucesso!`,
        dados: resultado,
      });
    }
  );

  /**
   * POST /api/cobrancas/:id/recebimentos
   * Registrar Recebimento / Pagamento (HU-021)
   */
  app.post(
    '/cobrancas/:id/recebimentos',
    { preHandler: [exigirPermissao(PermissaoAcesso.RECEBIMENTO_REGISTRAR)] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const tenant = request.tenant!;
      const { id: cobrancaId } = request.params as { id: string };

      const parseResult = RegistrarRecebimentoSchema.safeParse({
        ...request.body as any,
        cobrancaId,
      });

      if (!parseResult.success) {
        return reply.status(400).send({
          sucesso: false,
          mensagem: 'Dados inválidos do recebimento',
          erros: parseResult.error.errors.map((e) => ({
            campo: e.path.join('.'),
            mensagem: e.message,
          })),
        });
      }

      const { valor, meioPagamento, detalhes, parcelaId } = parseResult.data;

      const cobranca = await prisma.cobranca.findFirst({
        where: { id: cobrancaId, empresaId: tenant.empresaId },
        include: {
          parcelas: {
            orderBy: { numeroParcela: 'asc' },
          },
        },
      });

      if (!cobranca) {
        return reply.status(404).send({ sucesso: false, mensagem: 'Cobrança não encontrada.' });
      }

      const valorLiquido = Number(cobranca.valorLiquido);
      const valorRecebidoAtual = Number(cobranca.valorRecebido);
      const saldoDevedorGeral = valorLiquido - valorRecebidoAtual;

      if (saldoDevedorGeral <= 0) {
        return reply.status(400).send({
          sucesso: false,
          mensagem: 'Esta cobrança já se encontra totalmente liquidada.',
        });
      }

      const anoAtual = new Date().getFullYear();

      const resultado = await prisma.$transaction(async (tx) => {
        // Gerar sequencial de recebimento
        const ultimoRec = await tx.recebimento.findFirst({
          where: { empresaId: tenant.empresaId },
          orderBy: { numeroSequencial: 'desc' },
          select: { numeroSequencial: true },
        });

        const proximoNumero = (ultimoRec?.numeroSequencial ?? 0) + 1;
        const codigoFormatado = `REC-${anoAtual}-${String(proximoNumero).padStart(4, '0')}`;

        const recebimento = await tx.recebimento.create({
          data: {
            empresaId: tenant.empresaId,
            cobrancaId,
            codigoFormatado,
            numeroSequencial: proximoNumero,
            valor,
            meioPagamento,
            detalhes,
            usuarioId: tenant.usuarioId,
          },
        });

        // Abater o valor nas parcelas
        let saldoParaAplicar = valor;

        // Se uma parcela específica foi apontada, processa ela primeiro
        let parcelasPendentes = [...cobranca.parcelas.filter((p) => Number(p.saldoDevedor) > 0)];
        if (parcelaId) {
          const indexAlvo = parcelasPendentes.findIndex((p) => p.id === parcelaId);
          if (indexAlvo > -1) {
            const [pAlvo] = parcelasPendentes.splice(indexAlvo, 1);
            parcelasPendentes.unshift(pAlvo);
          }
        }

        for (const parc of parcelasPendentes) {
          if (saldoParaAplicar <= 0) break;

          const saldoParc = Number(parc.saldoDevedor);
          const valorAplicadoNaParcela = Math.min(saldoParaAplicar, saldoParc);
          const novoSaldoParc = Math.max(0, saldoParc - valorAplicadoNaParcela);
          const novoValorPago = Number(parc.valorPago) + valorAplicadoNaParcela;
          const statusParcela = novoSaldoParc === 0 ? StatusParcela.PAGA : StatusParcela.PENDENTE;

          await tx.parcelaCobranca.update({
            where: { id: parc.id },
            data: {
              valorPago: novoValorPago,
              saldoDevedor: novoSaldoParc,
              status: statusParcela,
            },
          });

          await tx.aplicacaoRecebimento.create({
            data: {
              empresaId: tenant.empresaId,
              recebimentoId: recebimento.id,
              parcelaId: parc.id,
              valorAplicado: valorAplicadoNaParcela,
            },
          });

          saldoParaAplicar -= valorAplicadoNaParcela;
        }

        // Atualizar saldo recebido da cobrança geral (se houver repasse de taxa de maquininha acima do saldo original, ajusta o valor líquido)
        const novoTotalRecebido = valorRecebidoAtual + valor;
        const novoValorLiquido = novoTotalRecebido > valorLiquido ? novoTotalRecebido : valorLiquido;
        const novoStatusCobranca =
          novoTotalRecebido >= novoValorLiquido - 0.01
            ? StatusCobranca.LIQUIDADA
            : StatusCobranca.PARCIALMENTE_LIQUIDADA;

        const cobrancaAtualizada = await tx.cobranca.update({
          where: { id: cobrancaId },
          data: {
            valorLiquido: novoValorLiquido,
            valorRecebido: novoTotalRecebido,
            status: novoStatusCobranca,
          },
        });

        return { recebimento, cobranca: cobrancaAtualizada };
      });

      await AuditoriaService.registrar({
        empresaId: tenant.empresaId,
        usuarioId: tenant.usuarioId,
        operacao: TipoOperacaoAuditoria.RECEBIMENTO_FINANCEIRO,
        entidade: 'Recebimento',
        entidadeId: resultado.recebimento.id,
        detalhes: {
          codigoFormatado: resultado.recebimento.codigoFormatado,
          cobrancaId,
          valor,
          meioPagamento,
          statusCobranca: resultado.cobranca.status,
        },
      });

      return reply.status(201).send({
        sucesso: true,
        mensagem: `Recebimento ${resultado.recebimento.codigoFormatado} registrado com sucesso!`,
        dados: {
          recebimento: resultado.recebimento,
          statusCobranca: resultado.cobranca.status,
          totalRecebido: Number(resultado.cobranca.valorRecebido),
        },
      });
    }
  );

  /**
   * DELETE /api/cobrancas/:id
   * Cancela / exclui uma cobrança que ainda não possui recebimentos registrados, permitindo reemitir ou ajustar valores.
   */
  app.delete(
    '/cobrancas/:id',
    { preHandler: [exigirPermissao(PermissaoAcesso.COBRANCA_GERAR)] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const tenant = request.tenant!;
      const { id } = request.params as { id: string };

      const cobranca = await prisma.cobranca.findFirst({
        where: { id, empresaId: tenant.empresaId },
      });

      if (!cobranca) {
        return reply.status(404).send({ sucesso: false, mensagem: 'Cobrança não encontrada.' });
      }

      if (Number(cobranca.valorRecebido) > 0) {
        return reply.status(400).send({
          sucesso: false,
          mensagem: 'Esta cobrança já possui pagamentos registrados e não pode ser excluída.',
        });
      }

      await prisma.cobranca.delete({ where: { id: cobranca.id } });

      await AuditoriaService.registrar({
        empresaId: tenant.empresaId,
        usuarioId: tenant.usuarioId,
        operacao: TipoOperacaoAuditoria.EXCLUSAO,
        entidade: 'Cobranca',
        entidadeId: cobranca.id,
        detalhes: { codigoFormatado: cobranca.codigoFormatado, motivo: 'Cancelamento antes de recebimento' },
      });

      return reply.send({
        sucesso: true,
        mensagem: `Cobrança ${cobranca.codigoFormatado} cancelada. Você já pode emitir uma nova cobrança ajustada.`,
      });
    }
  );

  /**
   * POST /api/atendimentos/:id/entrega
   * Liberação e Entrega do Veículo com Política de Débito (HU-022 / DOC-003)
   */
  app.post(
    '/atendimentos/:id/entrega',
    { preHandler: [exigirPermissao(PermissaoAcesso.ENTREGA_LIBERAR)] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const tenant = request.tenant!;
      const { id: atendimentoId } = request.params as { id: string };

      const parseResult = RegistrarEntregaSchema.safeParse({
        ...request.body as any,
        atendimentoId,
      });

      if (!parseResult.success) {
        return reply.status(400).send({
          sucesso: false,
          mensagem: 'Dados inválidos para registrar a entrega do veículo',
          erros: parseResult.error.errors.map((e) => ({
            campo: e.path.join('.'),
            mensagem: e.message,
          })),
        });
      }

      const {
        condicaoDevolucao,
        nomeRecebedor,
        documentoRecebedor,
        quilometragemSaida,
        observacoes,
        motivoLiberacaoComDebito,
      } = parseResult.data;

      // 1. Validar atendimento
      const atendimento = await prisma.atendimento.findFirst({
        where: { id: atendimentoId, empresaId: tenant.empresaId },
        include: {
          cobranca: true,
          entrega: true,
        },
      });

      if (!atendimento) {
        return reply.status(404).send({ sucesso: false, mensagem: 'Atendimento não encontrado.' });
      }

      if (atendimento.entrega) {
        return reply.status(400).send({
          sucesso: false,
          mensagem: 'Veículo já foi entregue anteriormente.',
        });
      }

      // 2. Política Financeira de Liberação (DOC-003 / DOC-004 / DOC-005)
      let liberadaComDebito = false;

      if (atendimento.cobranca && atendimento.cobranca.status !== StatusCobranca.LIQUIDADA) {
        const saldoPendente =
          Number(atendimento.cobranca.valorLiquido) - Number(atendimento.cobranca.valorRecebido);

        // Usuário precisa ter permissão especial de alçada ENTREGA_COM_DEBITO
        const temPermissaoDebito = tenant.permissoes.includes(PermissaoAcesso.ENTREGA_COM_DEBITO);

        if (!temPermissaoDebito) {
          return reply.status(403).send({
            sucesso: false,
            mensagem: `O veículo possui saldo pendente de ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(saldoPendente)}. A liberação de entrega com débito requer autorização de gestor (permissão ENTREGA_COM_DEBITO).`,
          });
        }

        if (!motivoLiberacaoComDebito) {
          return reply.status(400).send({
            sucesso: false,
            mensagem: 'Informe a justificativa/motivo para liberar a entrega com débito pendente.',
          });
        }

        liberadaComDebito = true;
      }

      const assinaturaEntregaBase64 = (request.body as any)?.assinaturaEntregaBase64 || null;

      const agora = new Date();

      const entrega = await prisma.$transaction(async (tx) => {
        const regEntrega = await tx.entregaVeiculo.create({
          data: {
            empresaId: tenant.empresaId,
            atendimentoId,
            condicaoDevolucao,
            nomeRecebedor,
            documentoRecebedor,
            quilometragemSaida,
            usuarioEntregaId: tenant.usuarioId,
            liberadaComDebito,
            motivoLiberacaoComDebito,
            observacoes,
            assinaturaEntregaBase64,
            dataHoraEntrega: agora,
          },
        });

        // Transiciona atendimento para ENTREGUE
        await tx.atendimento.update({
          where: { id: atendimentoId },
          data: {
            status: StatusAtendimento.ENTREGUE,
            finalizadoEm: agora,
          },
        });

        return regEntrega;
      });

      await AuditoriaService.registrar({
        empresaId: tenant.empresaId,
        usuarioId: tenant.usuarioId,
        operacao: TipoOperacaoAuditoria.ENTREGA_VEICULO,
        entidade: 'EntregaVeiculo',
        entidadeId: entrega.id,
        detalhes: {
          atendimentoId,
          nomeRecebedor,
          quilometragemSaida,
          liberadaComDebito,
          motivoLiberacaoComDebito,
        },
      });

      return reply.status(201).send({
        sucesso: true,
        mensagem: 'Veículo entregue com sucesso! Atendimento finalizado.',
        dados: entrega,
      });
    }
  );

  /**
   * GET /api/atendimentos/:id/entrega
   * Obter registro de entrega do veículo
   */
  app.get('/atendimentos/:id/entrega', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const { id: atendimentoId } = request.params as { id: string };

    const entrega = await prisma.entregaVeiculo.findFirst({
      where: { atendimentoId, empresaId: tenant.empresaId },
      include: {
        usuarioEntrega: { select: { id: true, nome: true, email: true } },
      },
    });

    if (!entrega) {
      return reply.send({ sucesso: true, dados: null });
    }

    return reply.send({ sucesso: true, dados: entrega });
  });

  // =============================================================
  // ONDA 1: CONTAS A PAGAR / DESPESAS FIXAS E VARIÁVEIS
  // =============================================================

  /**
   * GET /api/despesas
   * Lista despesas e contas a pagar da oficina com filtros e resumo financeiro
   */
  app.get('/despesas', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const { status, categoria, q } = request.query as {
      status?: string;
      categoria?: string;
      q?: string;
    };

    const where: any = { empresaId: tenant.empresaId };

    if (status && status !== 'TODAS' && status !== 'ATRASADA') {
      where.status = status;
    }
    if (categoria && categoria !== 'TODAS') {
      where.categoria = categoria;
    }
    if (q && q.trim()) {
      const termo = q.trim();
      where.OR = [
        { codigoFormatado: { contains: termo, mode: 'insensitive' } },
        { descricao: { contains: termo, mode: 'insensitive' } },
        { fornecedorNome: { contains: termo, mode: 'insensitive' } },
      ];
    }

    const despesasDb = await prisma.despesaPagar.findMany({
      where,
      include: {
        usuario: { select: { id: true, nome: true } },
      },
      orderBy: [{ status: 'desc' }, { dataVencimento: 'asc' }],
    });

    const hojeInicio = new Date();
    hojeInicio.setHours(0, 0, 0, 0);

    let despesas = despesasDb.map((d) => {
      const atrasada = d.status === 'PENDENTE' && new Date(d.dataVencimento) < hojeInicio;
      return {
        id: d.id,
        codigoFormatado: d.codigoFormatado,
        descricao: d.descricao,
        categoria: d.categoria,
        fornecedorNome: d.fornecedorNome,
        valor: Number(d.valor),
        dataVencimento: d.dataVencimento,
        dataPagamento: d.dataPagamento,
        status: atrasada ? 'ATRASADA' : d.status,
        meioPagamento: d.meioPagamento,
        recorrente: d.recorrente,
        observacoes: d.observacoes,
        usuarioNome: d.usuario?.nome || 'Sistema',
        criadoEm: d.criadoEm,
      };
    });

    if (status === 'ATRASADA') {
      despesas = despesas.filter((d) => d.status === 'ATRASADA');
    }

    const totalPago = despesas
      .filter((d) => d.status === 'PAGA')
      .reduce((acc, d) => acc + d.valor, 0);
    const totalPendente = despesas
      .filter((d) => d.status === 'PENDENTE' || d.status === 'ATRASADA')
      .reduce((acc, d) => acc + d.valor, 0);
    const totalAtrasado = despesas
      .filter((d) => d.status === 'ATRASADA')
      .reduce((acc, d) => acc + d.valor, 0);

    return reply.send({
      sucesso: true,
      resumo: {
        totalPago,
        totalPendente,
        totalAtrasado,
        totalGeral: totalPago + totalPendente,
      },
      dados: despesas,
    });
  });

  /**
   * POST /api/despesas
   * Lança uma nova conta a pagar (ou despesa já paga), com opção de parcelamento mensal
   */
  app.post('/despesas', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const body = request.body as {
      descricao: string;
      categoria?: string;
      fornecedorNome?: string;
      valor: number;
      dataVencimento: string;
      numeroParcelas?: number;
      recorrente?: boolean;
      jaPaga?: boolean;
      meioPagamento?: string;
      observacoes?: string;
    };

    if (!body.descricao || !body.descricao.trim()) {
      return reply.status(400).send({ sucesso: false, mensagem: 'Informe a descrição da despesa.' });
    }
    const valorNum = Number(body.valor);
    if (!valorNum || valorNum <= 0) {
      return reply.status(400).send({ sucesso: false, mensagem: 'Informe um valor maior que zero.' });
    }

    const numParcelas = Math.max(1, Math.min(24, Number(body.numeroParcelas) || 1));
    const dataBase = body.dataVencimento ? new Date(`${body.dataVencimento}T12:00:00`) : new Date();
    const anoAtual = dataBase.getFullYear();

    const criadas = await prisma.$transaction(async (tx) => {
      const ultima = await tx.despesaPagar.findFirst({
        where: { empresaId: tenant.empresaId },
        orderBy: { numeroSequencial: 'desc' },
        select: { numeroSequencial: true },
      });

      let seq = (ultima?.numeroSequencial ?? 0) + 1;
      const lista = [];
      const valorParcela = numParcelas > 1 ? Math.round((valorNum / numParcelas) * 100) / 100 : valorNum;

      for (let i = 1; i <= numParcelas; i++) {
        const venc = new Date(dataBase);
        venc.setMonth(venc.getMonth() + (i - 1));

        const codigoFormatado = `PAG-${anoAtual}-${String(seq).padStart(4, '0')}`;
        const descFinal =
          numParcelas > 1 ? `${body.descricao.trim()} (${i}/${numParcelas})` : body.descricao.trim();
        const marcarPaga = Boolean(body.jaPaga) && i === 1;

        const reg = await tx.despesaPagar.create({
          data: {
            empresaId: tenant.empresaId,
            numeroSequencial: seq,
            codigoFormatado,
            descricao: descFinal,
            categoria: body.categoria || 'OUTROS',
            fornecedorNome: body.fornecedorNome?.trim() || null,
            valor: valorParcela,
            dataVencimento: venc,
            dataPagamento: marcarPaga ? new Date() : null,
            status: marcarPaga ? 'PAGA' : 'PENDENTE',
            meioPagamento: marcarPaga ? body.meioPagamento || 'PIX' : null,
            recorrente: Boolean(body.recorrente),
            observacoes: body.observacoes?.trim() || null,
            usuarioId: tenant.usuarioId,
          },
        });

        lista.push(reg);
        seq++;
      }
      return lista;
    });

    return reply.status(201).send({
      sucesso: true,
      mensagem:
        criadas.length > 1
          ? `${criadas.length} parcelas de despesa lançadas com sucesso!`
          : `Despesa ${criadas[0].codigoFormatado} lançada com sucesso!`,
      dados: criadas,
    });
  });

  /**
   * PATCH /api/despesas/:id/pagar
   * Marca uma despesa / conta a pagar como PAGA
   */
  app.patch('/despesas/:id/pagar', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const { id } = request.params as { id: string };
    const body = (request.body as { meioPagamento?: string; dataPagamento?: string; observacoes?: string }) || {};

    const despesa = await prisma.despesaPagar.findFirst({
      where: { id, empresaId: tenant.empresaId },
    });

    if (!despesa) {
      return reply.status(404).send({ sucesso: false, mensagem: 'Despesa não encontrada.' });
    }

    const atualizada = await prisma.despesaPagar.update({
      where: { id: despesa.id },
      data: {
        status: 'PAGA',
        meioPagamento: body.meioPagamento || despesa.meioPagamento || 'PIX',
        dataPagamento: body.dataPagamento ? new Date(`${body.dataPagamento}T12:00:00`) : new Date(),
        observacoes: body.observacoes !== undefined ? body.observacoes : despesa.observacoes,
      },
    });

    return reply.send({
      sucesso: true,
      mensagem: `Pagamento da despesa ${atualizada.codigoFormatado} confirmado!`,
      dados: { ...atualizada, valor: Number(atualizada.valor) },
    });
  });

  /**
   * DELETE /api/despesas/:id
   * Remove uma despesa cadastrada
   */
  app.delete('/despesas/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const { id } = request.params as { id: string };

    const despesa = await prisma.despesaPagar.findFirst({
      where: { id, empresaId: tenant.empresaId },
    });

    if (!despesa) {
      return reply.status(404).send({ sucesso: false, mensagem: 'Despesa não encontrada.' });
    }

    await prisma.despesaPagar.delete({ where: { id: despesa.id } });
    return reply.send({
      sucesso: true,
      mensagem: `Despesa ${despesa.codigoFormatado} removida com sucesso.`,
    });
  });

  // =============================================================
  // ONDA 1: FLUXO DE CAIXA UNIFICADO (ENTRADAS VS. SAÍDAS)
  // =============================================================

  /**
   * GET /api/financeiro/fluxo-caixa
   * Consolida todas as entradas (Recebimentos de OS + Vendas Balcão) e saídas (Contas a Pagar)
   */
  app.get('/financeiro/fluxo-caixa', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const { dataInicio, dataFim } = request.query as { dataInicio?: string; dataFim?: string };

    const filtroDataRec: any = {};
    const filtroDataDesp: any = {};
    const filtroDataBalcao: any = {};

    if (dataInicio) {
      const di = new Date(`${dataInicio}T00:00:00`);
      filtroDataRec.gte = di;
      filtroDataDesp.gte = di;
      filtroDataBalcao.gte = di;
    }
    if (dataFim) {
      const df = new Date(`${dataFim}T23:59:59`);
      filtroDataRec.lte = df;
      filtroDataDesp.lte = df;
      filtroDataBalcao.lte = df;
    }

    const [recebimentos, vendasBalcao, cobrancasAbertas, despesasPagas, despesasPendentes] = await Promise.all([
      prisma.recebimento.findMany({
        where: {
          empresaId: tenant.empresaId,
          ...(Object.keys(filtroDataRec).length ? { dataHoraRecebimento: filtroDataRec } : {}),
        },
        include: {
          cobranca: {
            include: {
              atendimento: {
                select: {
                  codigoFormatado: true,
                  cliente: { select: { nomeRazao: true } },
                },
              },
            },
          },
        },
        orderBy: { dataHoraRecebimento: 'desc' },
      }),
      prisma.vendaBalcao.findMany({
        where: {
          empresaId: tenant.empresaId,
          status: 'CONCLUIDA',
          ...(Object.keys(filtroDataBalcao).length ? { criadoEm: filtroDataBalcao } : {}),
        },
        orderBy: { criadoEm: 'desc' },
      }),
      prisma.cobranca.findMany({
        where: {
          empresaId: tenant.empresaId,
          status: { not: StatusCobranca.LIQUIDADA },
        },
      }),
      prisma.despesaPagar.findMany({
        where: {
          empresaId: tenant.empresaId,
          status: 'PAGA',
          ...(Object.keys(filtroDataDesp).length ? { dataPagamento: filtroDataDesp } : {}),
        },
        orderBy: { dataPagamento: 'desc' },
      }),
      prisma.despesaPagar.findMany({
        where: {
          empresaId: tenant.empresaId,
          status: 'PENDENTE',
        },
        orderBy: { dataVencimento: 'asc' },
      }),
    ]);

    const totalRecebidoOS = recebimentos.reduce((acc, r) => acc + Number(r.valor), 0);
    const totalVendasBalcao = vendasBalcao.reduce((acc, v) => acc + Number(v.valorTotal), 0);
    const totalEntradasRealizadas = totalRecebidoOS + totalVendasBalcao;

    const totalSaidasPagas = despesasPagas.reduce((acc, d) => acc + Number(d.valor), 0);
    const saldoCaixaReal = totalEntradasRealizadas - totalSaidasPagas;

    const totalAReceber = cobrancasAbertas.reduce(
      (acc, c) => acc + Math.max(0, Number(c.valorLiquido) - Number(c.valorRecebido)),
      0
    );
    const totalAPagar = despesasPendentes.reduce((acc, d) => acc + Number(d.valor), 0);
    const saldoProjetado = saldoCaixaReal + totalAReceber - totalAPagar;

    // Agrupar saídas pagas por categoria
    const porCategoriaMap = new Map<string, number>();
    for (const d of despesasPagas) {
      porCategoriaMap.set(d.categoria, (porCategoriaMap.get(d.categoria) || 0) + Number(d.valor));
    }
    const despesasPorCategoria = Array.from(porCategoriaMap.entries())
      .map(([categoria, valor]) => ({ categoria, valor }))
      .sort((a, b) => b.valor - a.valor);

    // Extrato cronológico unificado
    const movimentacoes = [
      ...recebimentos.map((r) => ({
        id: `rec-${r.id}`,
        tipo: 'ENTRADA' as const,
        origem: 'ORDEM_SERVICO',
        codigo: r.codigoFormatado,
        descricao: `Recebimento ${r.cobranca?.atendimento?.codigoFormatado || ''} — ${r.cobranca?.atendimento?.cliente?.nomeRazao || 'Cliente'}`,
        categoria: 'SERVICOS_OS',
        meioPagamento: r.meioPagamento,
        valor: Number(r.valor),
        data: r.dataHoraRecebimento,
      })),
      ...vendasBalcao.map((v) => ({
        id: `vb-${v.id}`,
        tipo: 'ENTRADA' as const,
        origem: 'VENDA_BALCAO',
        codigo: v.codigoVenda,
        descricao: `Venda Balcão — ${v.clienteNome}`,
        categoria: 'VENDA_PECAS',
        meioPagamento: v.formaPagamento,
        valor: Number(v.valorTotal),
        data: v.criadoEm,
      })),
      ...despesasPagas.map((d) => ({
        id: `pag-${d.id}`,
        tipo: 'SAIDA' as const,
        origem: 'CONTA_PAGAR',
        codigo: d.codigoFormatado,
        descricao: d.fornecedorNome ? `${d.descricao} (${d.fornecedorNome})` : d.descricao,
        categoria: d.categoria,
        meioPagamento: d.meioPagamento || 'PIX',
        valor: Number(d.valor),
        data: d.dataPagamento || d.dataVencimento,
      })),
    ].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());

    return reply.send({
      sucesso: true,
      dados: {
        resumo: {
          totalEntradasRealizadas,
          totalRecebidoOS,
          totalVendasBalcao,
          totalSaidasPagas,
          saldoCaixaReal,
          totalAReceber,
          totalAPagar,
          saldoProjetado,
        },
        despesasPorCategoria,
        movimentacoes: movimentacoes.slice(0, 120),
      },
    });
  });

  // =============================================================
  // ONDA 1: COMISSÃO DE MECÂNICOS / TÉCNICOS DA EQUIPE
  // =============================================================

  /**
   * GET /api/financeiro/comissoes
   * Calcula a comissão de cada técnico/colaborador com base na mão de obra das OS concluídas no período
   */
  app.get('/financeiro/comissoes', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const { dataInicio, dataFim } = request.query as { dataInicio?: string; dataFim?: string };

    const filtroDataOS: any = {};
    if (dataInicio) filtroDataOS.gte = new Date(`${dataInicio}T00:00:00`);
    if (dataFim) filtroDataOS.lte = new Date(`${dataFim}T23:59:59`);

    const [vinculos, ordens] = await Promise.all([
      prisma.vinculoUsuarioEmpresa.findMany({
        where: { empresaId: tenant.empresaId, ativo: true },
        include: {
          usuario: { select: { id: true, nome: true, email: true } },
          perfis: { include: { perfil: true } },
        },
      }),
      prisma.ordemServico.findMany({
        where: {
          empresaId: tenant.empresaId,
          status: 'CONCLUIDA',
          ...(Object.keys(filtroDataOS).length ? { dataConclusao: filtroDataOS } : {}),
        },
        include: {
          atividades: {
            select: { mecanicoId: true, status: true },
          },
          atendimento: {
            select: {
              codigoFormatado: true,
              cliente: { select: { nomeRazao: true } },
              veiculo: { select: { modelo: true, placa: true } },
              cobranca: { select: { valorLiquido: true, valorRecebido: true, status: true } },
              orcamento: {
                select: {
                  versoes: {
                    orderBy: { numeroVersao: 'desc' },
                    take: 1,
                    select: { valorTotalServicos: true, valorTotalFinal: true },
                  },
                },
              },
            },
          },
        },
        orderBy: { dataConclusao: 'desc' },
      }),
    ]);

    const resumoPorUsuario = new Map<
      string,
      {
        usuarioId: string;
        nome: string;
        email: string;
        perfis: string[];
        percentualComissao: number;
        qtdOS: number;
        baseServicos: number;
        valorComissao: number;
        itens: Array<{
          osCodigo: string;
          atendimentoCodigo: string;
          cliente: string;
          veiculo: string;
          dataConclusao: Date | null;
          baseCalculo: number;
          comissaoGerada: number;
          statusFinanceiro: string;
        }>;
      }
    >();

    for (const v of vinculos) {
      resumoPorUsuario.set(v.usuario.id, {
        usuarioId: v.usuario.id,
        nome: v.usuario.nome,
        email: v.usuario.email,
        perfis: v.perfis.map((p) => p.perfil.nome),
        percentualComissao: Number((v as any).percentualComissao || 0),
        qtdOS: 0,
        baseServicos: 0,
        valorComissao: 0,
        itens: [],
      });
    }

    for (const os of ordens) {
      const versao = os.atendimento.orcamento?.versoes?.[0];
      const baseMaoDeObra =
        versao && Number(versao.valorTotalServicos) > 0
          ? Number(versao.valorTotalServicos)
          : os.atendimento.cobranca
          ? Number(os.atendimento.cobranca.valorLiquido)
          : versao
          ? Number(versao.valorTotalFinal)
          : 0;

      // Identificar mecânicos participantes (responsável da OS ou apontados nas atividades)
      const mecanicosSet = new Set<string>();
      if (os.responsavelMecanicoId) mecanicosSet.add(os.responsavelMecanicoId);
      for (const atv of os.atividades) {
        if (atv.mecanicoId) mecanicosSet.add(atv.mecanicoId);
      }

      const participantes = Array.from(mecanicosSet).filter((id) => resumoPorUsuario.has(id));
      if (participantes.length === 0) continue;

      const cotaBase = baseMaoDeObra / participantes.length;

      for (const userId of participantes) {
        const entry = resumoPorUsuario.get(userId)!;
        const comissao = Math.round(((cotaBase * entry.percentualComissao) / 100) * 100) / 100;
        entry.qtdOS += 1;
        entry.baseServicos += cotaBase;
        entry.valorComissao += comissao;
        entry.itens.push({
          osCodigo: os.codigoFormatado,
          atendimentoCodigo: os.atendimento.codigoFormatado,
          cliente: os.atendimento.cliente.nomeRazao,
          veiculo: `${os.atendimento.veiculo.modelo} (${os.atendimento.veiculo.placa})`,
          dataConclusao: os.dataConclusao,
          baseCalculo: Math.round(cotaBase * 100) / 100,
          comissaoGerada: comissao,
          statusFinanceiro: os.atendimento.cobranca?.status || 'SEM_COBRANCA',
        });
      }
    }

    const lista = Array.from(resumoPorUsuario.values()).sort((a, b) => b.valorComissao - a.valorComissao);
    const totalComissoes = lista.reduce((acc, item) => acc + item.valorComissao, 0);

    return reply.send({
      sucesso: true,
      resumo: {
        totalComissoes: Math.round(totalComissoes * 100) / 100,
        totalOSConcluidas: ordens.length,
      },
      dados: lista,
    });
  });

  /**
   * POST /api/financeiro/comissoes/lancar-despesa
   * Converte a comissão calculada de um mecânico em um título no Contas a Pagar
   */
  app.post('/financeiro/comissoes/lancar-despesa', async (request: FastifyRequest, reply: FastifyReply) => {
    const tenant = request.tenant!;
    const body = request.body as {
      nomeColaborador: string;
      valor: number;
      referencia?: string;
      dataVencimento?: string;
    };

    const valorNum = Number(body.valor);
    if (!body.nomeColaborador || !valorNum || valorNum <= 0) {
      return reply.status(400).send({
        sucesso: false,
        mensagem: 'Informe o colaborador e um valor de comissão maior que zero.',
      });
    }

    const venc = body.dataVencimento ? new Date(`${body.dataVencimento}T12:00:00`) : new Date();
    const anoAtual = venc.getFullYear();

    const ultima = await prisma.despesaPagar.findFirst({
      where: { empresaId: tenant.empresaId },
      orderBy: { numeroSequencial: 'desc' },
      select: { numeroSequencial: true },
    });

    const seq = (ultima?.numeroSequencial ?? 0) + 1;
    const codigoFormatado = `PAG-${anoAtual}-${String(seq).padStart(4, '0')}`;

    const despesa = await prisma.despesaPagar.create({
      data: {
        empresaId: tenant.empresaId,
        numeroSequencial: seq,
        codigoFormatado,
        descricao: `Comissão Técnica — ${body.nomeColaborador}${body.referencia ? ` (${body.referencia})` : ''}`,
        categoria: 'COMISSAO',
        fornecedorNome: body.nomeColaborador,
        valor: valorNum,
        dataVencimento: venc,
        status: 'PENDENTE',
        usuarioId: tenant.usuarioId,
      },
    });

    return reply.status(201).send({
      sucesso: true,
      mensagem: `Comissão lançada no Contas a Pagar (${despesa.codigoFormatado})!`,
      dados: { ...despesa, valor: Number(despesa.valor) },
    });
  });
}
