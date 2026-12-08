import React, { useState, useEffect } from 'react';
import {
  ClipboardPlus,
  Wrench,
  Car,
  Users,
  DollarSign,
  Package,
  Building2,
  ArrowRight,
  Clock,
  CheckCircle2,
  Stethoscope,
  FileSpreadsheet,
  ShieldCheck,
  ClipboardList,
  Camera,
  RefreshCw,
  BookOpen,
} from 'lucide-react';
import { Atendimento, Cobranca, OrdemServico, UserTenantContext } from '../types';
import { apiRequest } from '../api';
import { useDemoPlan } from '../context/DemoPlanContext';
import { NovoAtendimentoModal } from './NovoAtendimentoModal';

interface DashboardOficinaTabProps {
  context: UserTenantContext;
  podeGerenciarOficina: boolean;
  onNavegarAba: (aba: any) => void;
}

export const DashboardOficinaTab: React.FC<DashboardOficinaTabProps> = ({
  context,
  podeGerenciarOficina,
  onNavegarAba,
}) => {
  const { planoAtivo, infoPlano } = useDemoPlan();
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [ordens, setOrdens] = useState<OrdemServico[]>([]);
  const [cobrancas, setCobrancas] = useState<Cobranca[]>([]);
  const [totalClientes, setTotalClientes] = useState(0);
  const [totalServicos, setTotalServicos] = useState(0);
  const [totalProdutos, setTotalProdutos] = useState(0);
  const [saldoCaixaReal, setSaldoCaixaReal] = useState<number | null>(null);
  const [totalAPagar, setTotalAPagar] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [showNovoAtendimento, setShowNovoAtendimento] = useState(false);

  const carregarIndicadores = async () => {
    setLoading(true);
    const promises: Promise<any>[] = [
      apiRequest<Atendimento[]>('/atendimentos?status=TODOS'),
      apiRequest<OrdemServico[]>('/os'),
      apiRequest<Cobranca[]>('/cobrancas'),
      apiRequest<any[]>('/clientes'),
      apiRequest<any[]>('/os/catalogo-servicos'),
      apiRequest<any>('/financeiro/fluxo-caixa'),
      apiRequest<any[]>('/produtos'),
    ];

    const resultados = await Promise.all(promises);
    const [resAtend, resOS, resCob, resCli, resSrv, resFluxo, resProd] = resultados;

    if (resAtend?.sucesso && Array.isArray(resAtend.dados)) setAtendimentos(resAtend.dados);
    if (resOS?.sucesso && Array.isArray(resOS.dados)) setOrdens(resOS.dados);
    if (resCob?.sucesso && Array.isArray(resCob.dados)) setCobrancas(resCob.dados);
    if (resCli?.sucesso && Array.isArray(resCli.dados)) setTotalClientes(resCli.dados.length);
    if (resSrv?.sucesso && Array.isArray(resSrv.dados)) setTotalServicos(resSrv.dados.length);
    if (resFluxo?.sucesso && resFluxo.dados?.resumo) {
      setSaldoCaixaReal(Number(resFluxo.dados.resumo.saldoCaixaReal || 0));
      setTotalAPagar(Number(resFluxo.dados.resumo.totalAPagar || 0));
    }
    if (resProd?.sucesso && Array.isArray(resProd.dados)) setTotalProdutos(resProd.dados.length);

    setLoading(false);
  };

  useEffect(() => {
    carregarIndicadores();
  }, [planoAtivo, context.empresaId]);

  // Métricas por etapa do fluxo da oficina
  const countRecepcao = atendimentos.filter((a) => ['CONFIRMADO', 'RASCUNHO'].includes(a.status)).length;
  const countDiagnostico = atendimentos.filter((a) => a.status === 'EM_DIAGNOSTICO').length;
  const countOrcamento = atendimentos.filter((a) =>
    ['ORCAMENTO_PENDENTE', 'AGUARDANDO_APROVACAO'].includes(a.status)
  ).length;
  const countExecucao = atendimentos.filter((a) => a.status === 'EM_EXECUCAO').length;
  const countInspecao = atendimentos.filter((a) => a.status === 'AGUARDANDO_INSPECAO').length;
  const countProntos = atendimentos.filter((a) => a.status === 'PRONTO_PARA_ENTREGA').length;
  const countEntregues = atendimentos.filter((a) => a.status === 'ENTREGUE').length;

  const noPatioAtivos = countRecepcao + countDiagnostico + countOrcamento + countExecucao + countInspecao + countProntos;
  const osEmAndamento = ordens.filter((o) => o.status !== 'CONCLUIDA' && o.status !== 'CANCELADA').length;
  const totalRecebido = cobrancas.reduce((acc, c) => acc + Number(c.valorRecebido || 0), 0);
  const totalAReceber = cobrancas.reduce((acc, c) => acc + Number(c.saldoDevedor || 0), 0);

  const atendimentosRecentes = atendimentos.filter((a) => a.status !== 'ENTREGUE').slice(0, 6);

  const formatBRL = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  const etapasFluxo = [
    {
      label: 'Recepção',
      count: countRecepcao,
      cor: '#0ea5e9',
      icon: <ClipboardList size={18} color="#0ea5e9" />,
    },
    {
      label: 'Diagnóstico',
      count: countDiagnostico,
      cor: '#8b5cf6',
      icon: <Stethoscope size={18} color="#8b5cf6" />,
    },
    {
      label: 'Orçamento',
      count: countOrcamento,
      cor: '#f59e0b',
      icon: <FileSpreadsheet size={18} color="#f59e0b" />,
    },
    {
      label: 'Execução / Serviços',
      count: countExecucao,
      cor: '#3b82f6',
      icon: <Wrench size={18} color="#3b82f6" />,
    },
    {
      label: 'Inspeção',
      count: countInspecao,
      cor: '#ec4899',
      icon: <ShieldCheck size={18} color="#ec4899" />,
    },
    {
      label: 'Pronto p/ Retirada',
      count: countProntos,
      cor: '#10b981',
      icon: <CheckCircle2 size={18} color="#10b981" />,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Barra de Acesso Rápido aos Cadastros & Configurações (logo abaixo do cabeçalho) */}
      <div className="glass-panel" style={{ padding: '14px 18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '6px' }}>
          <span style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-main)' }}>
            Acesso Rápido aos Cadastros & Configurações
          </span>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            Atalhos diretos para serviços, clientes/veículos, estoque e gestão da oficina
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '10px',
          }}
        >
          {/* Cadastro de Serviços */}
          <button
            type="button"
            onClick={() => onNavegarAba('CATALOGO_SERVICOS')}
            style={{
              textAlign: 'left',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              padding: '12px 14px',
              cursor: 'pointer',
              color: 'inherit',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              transition: 'all 0.15s',
            }}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '9px',
                background: 'rgba(245, 158, 11, 0.15)',
                color: 'var(--accent-amber)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <BookOpen size={19} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Cadastro de Serviços</div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '1px' }}>
                {totalServicos} serviços cadastrados
              </div>
            </div>
          </button>

          {/* Cadastro de Clientes + Veículos */}
          <button
            type="button"
            onClick={() => onNavegarAba('CLIENTES_VEICULOS')}
            style={{
              textAlign: 'left',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              padding: '12px 14px',
              cursor: 'pointer',
              color: 'inherit',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              transition: 'all 0.15s',
            }}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '9px',
                background: 'rgba(14, 165, 233, 0.15)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Users size={19} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Clientes & Veículos</div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '1px' }}>
                {totalClientes} cliente(s) e frota cadastrados
              </div>
            </div>
          </button>

          {/* Peças (Cadastro simples no Básico; Controle completo de Estoque no Intermediário/Avançado) */}
          <button
            type="button"
            onClick={() => onNavegarAba('ESTOQUE')}
            style={{
              textAlign: 'left',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              padding: '12px 14px',
              cursor: 'pointer',
              color: 'inherit',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              transition: 'all 0.15s',
            }}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '9px',
                background: 'rgba(16, 185, 129, 0.15)',
                color: 'var(--accent-green)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Package size={19} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                {planoAtivo === 'BASICO' ? 'Cadastro de Peças (F8)' : 'Estoque & Peças (F8)'}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '1px' }}>
                {totalProdutos} {planoAtivo === 'BASICO' ? 'peça(s) cadastrada(s)' : 'item(ns) no almoxarifado'}
              </div>
            </div>
          </button>

          {/* Dados da Oficina & Usuários/Permissões (mediante perfil de acesso) */}
          {podeGerenciarOficina && (
            <button
              type="button"
              onClick={() => onNavegarAba('MINHA_OFICINA')}
              style={{
                textAlign: 'left',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                padding: '12px 14px',
                cursor: 'pointer',
                color: 'inherit',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                transition: 'all 0.15s',
              }}
            >
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '9px',
                  background: 'rgba(139, 92, 246, 0.15)',
                  color: 'var(--accent-purple)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Building2 size={19} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Minha Oficina & Equipe</div>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '1px' }}>
                  Dados, Logo, Usuários e Permissões
                </div>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Cabeçalho de Boas-Vindas & Ação Rápida */}
      <div
        className="glass-panel"
        style={{
          padding: '22px 26px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {context.logoUrl ? (
            <img
              src={context.logoUrl}
              alt={context.razaoSocialEmpresa}
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '14px',
                objectFit: 'cover',
                border: '2px solid var(--primary)',
                flexShrink: 0,
              }}
            />
          ) : (
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '14px',
                background: 'var(--primary-glow)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--primary)',
                flexShrink: 0,
              }}
            >
              <Building2 size={28} />
            </div>
          )}

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.45rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
                {context.razaoSocialEmpresa}
              </h1>
              <span className={`badge ${infoPlano.badgeCor}`} style={{ fontSize: '0.72rem' }}>
                {infoPlano.nome}
              </span>
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Olá, <strong>{context.nomeUsuario}</strong> — acompanhe o pátio, as ordens de serviço e o caixa em tempo real.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            onClick={carregarIndicadores}
            className="btn btn-secondary"
            title="Atualizar indicadores"
            style={{ padding: '10px 12px' }}
          >
            <RefreshCw size={16} />
          </button>

          <button
            type="button"
            onClick={() => onNavegarAba('ATENDIMENTOS')}
            className="btn btn-secondary"
            style={{ padding: '10px 16px', fontWeight: 600 }}
          >
            <ClipboardList size={17} color="var(--primary)" /> Ver Kanban do Pátio
          </button>

          <button
            type="button"
            onClick={() => setShowNovoAtendimento(true)}
            className="btn btn-primary"
            style={{ padding: '10px 20px', fontWeight: 700, fontSize: '0.9rem' }}
          >
            <ClipboardPlus size={18} /> + Abrir Novo Atendimento
          </button>
        </div>
      </div>

      {/* 4 Indicadores Principais da Oficina */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '16px',
        }}
      >
        <div
          className="glass-panel"
          onClick={() => onNavegarAba('ATENDIMENTOS')}
          style={{ padding: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '16px' }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'rgba(14, 165, 233, 0.15)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Car size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Atendimentos no Pátio</div>
            <div style={{ fontSize: '1.55rem', fontWeight: 800, lineHeight: 1.2 }}>{noPatioAtivos}</div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', marginTop: '2px' }}>
              {countEntregues} entregue(s) no histórico
            </div>
          </div>
        </div>

        <div
          className="glass-panel"
          onClick={() => onNavegarAba('ORDENS_SERVICO')}
          style={{ padding: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '16px' }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'rgba(245, 158, 11, 0.15)',
              color: 'var(--accent-amber)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Wrench size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Ordens de Serviço Abertas</div>
            <div style={{ fontSize: '1.55rem', fontWeight: 800, color: 'var(--accent-amber)', lineHeight: 1.2 }}>
              {osEmAndamento}
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', marginTop: '2px' }}>
              {ordens.length} OS no total
            </div>
          </div>
        </div>

        <div
          className="glass-panel"
          onClick={() => onNavegarAba('ATENDIMENTOS')}
          style={{ padding: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '16px' }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'rgba(16, 185, 129, 0.15)',
              color: 'var(--accent-green)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <CheckCircle2 size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Prontos para Entrega</div>
            <div style={{ fontSize: '1.55rem', fontWeight: 800, color: 'var(--accent-green)', lineHeight: 1.2 }}>
              {countProntos}
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', marginTop: '2px' }}>
              {countInspecao} em inspeção de qualidade
            </div>
          </div>
        </div>

        <div
          className="glass-panel"
          onClick={() => onNavegarAba('FINANCEIRO')}
          style={{ padding: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '16px' }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'rgba(139, 92, 246, 0.15)',
              color: 'var(--accent-purple)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <DollarSign size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Saldo Líquido de Caixa</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: (saldoCaixaReal ?? totalRecebido) >= 0 ? 'var(--accent-green)' : '#ef4444', lineHeight: 1.2 }}>
              {formatBRL(saldoCaixaReal ?? totalRecebido)}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              A receber: <strong style={{ color: totalAReceber > 0 ? 'var(--accent-amber)' : 'inherit' }}>{formatBRL(totalAReceber)}</strong>
              {totalAPagar > 0 && (
                <>
                  {' '}• A pagar: <strong style={{ color: '#ef4444' }}>{formatBRL(totalAPagar)}</strong>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Resumo Visual da Esteira de Atendimento (Kanban) */}
      <div className="glass-panel" style={{ padding: '20px 22px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '14px',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>Fluxo Atual do Pátio (Etapas do Kanban)</h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Clique em qualquer etapa para abrir o Quadro Kanban e movimentar os serviços.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavegarAba('ATENDIMENTOS')}
            className="btn btn-secondary"
            style={{ fontSize: '0.78rem', padding: '6px 12px' }}
          >
            Abrir Esteira Completa <ArrowRight size={14} />
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '10px',
          }}
        >
          {etapasFluxo.map((et) => (
            <div
              key={et.label}
              onClick={() => onNavegarAba('ATENDIMENTOS')}
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                borderTop: `3px solid ${et.cor}`,
                borderRadius: 'var(--radius-sm)',
                padding: '14px 12px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                {et.icon}
                <span style={{ fontSize: '1.4rem', fontWeight: 800, color: et.cor }}>{et.count}</span>
              </div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>{et.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Últimos Atendimentos em Aberto no Pátio */}
      <div className="glass-panel" style={{ padding: '20px 22px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '14px',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>
            Serviços em Andamento no Pátio ({atendimentosRecentes.length})
          </h3>
          <button
            type="button"
            onClick={() => onNavegarAba('ORDENS_SERVICO')}
            className="btn btn-secondary"
            style={{ fontSize: '0.78rem', padding: '6px 12px' }}
          >
            Ver Todas as OS <ArrowRight size={14} />
          </button>
        </div>

        {loading ? (
          <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            Carregando atendimentos da oficina...
          </div>
        ) : atendimentosRecentes.length === 0 ? (
          <div
            style={{
              padding: '32px',
              textAlign: 'center',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <p style={{ marginBottom: '12px', fontSize: '0.88rem' }}>
              Nenhum atendimento aberto no pátio no momento.
            </p>
            <button
              type="button"
              onClick={() => setShowNovoAtendimento(true)}
              className="btn btn-primary"
              style={{ fontSize: '0.84rem' }}
            >
              <ClipboardPlus size={16} /> Abrir Primeiro Atendimento
            </button>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              gap: '12px',
            }}
          >
            {atendimentosRecentes.map((at) => (
              <div
                key={at.id}
                onClick={() => onNavegarAba('ATENDIMENTOS')}
                style={{
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '14px',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '0.92rem' }}>
                    {at.codigoFormatado}
                  </span>
                  <span className="badge badge-blue" style={{ fontSize: '0.68rem' }}>
                    {at.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                  {at.veiculo.placa.startsWith('SRV') ? '🛠️ ' : '🚗 '}
                  {at.veiculo.marca} {at.veiculo.modelo}{' '}
                  <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({at.veiculo.placa})</span>
                </div>

                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Cliente: <strong>{at.cliente.nomeRazao}</strong>
                </div>

                <div
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text-dim)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: '8px',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={12} /> {new Date(at.dataEntrada).toLocaleDateString('pt-BR')}
                  </span>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    {(at.fotosCount || 0) > 0 && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: 'var(--primary)' }}>
                        <Camera size={12} /> {at.fotosCount}
                      </span>
                    )}
                    {at.cobranca && (
                      <span className={`badge ${at.cobranca.status === 'LIQUIDADA' ? 'badge-green' : 'badge-amber'}`} style={{ fontSize: '0.65rem' }}>
                        {formatBRL(at.cobranca.valorLiquido)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showNovoAtendimento && (
        <NovoAtendimentoModal
          onClose={() => setShowNovoAtendimento(false)}
          onSuccess={() => {
            setShowNovoAtendimento(false);
            carregarIndicadores();
          }}
        />
      )}
    </div>
  );
};
