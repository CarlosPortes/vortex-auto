import React, { useState, useEffect } from 'react';
import {
  ClipboardPlus,
  Wrench,
  Car,
  DollarSign,
  ArrowRight,
  Clock,
  CheckCircle2,
  Stethoscope,
  FileSpreadsheet,
  ShieldCheck,
  ClipboardList,
  Camera,
  RefreshCw,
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
  onNavegarAba,
}) => {
  const { planoAtivo, infoPlano } = useDemoPlan();
  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [ordens, setOrdens] = useState<OrdemServico[]>([]);
  const [cobrancas, setCobrancas] = useState<Cobranca[]>([]);
  const [saldoCaixaReal, setSaldoCaixaReal] = useState<number | null>(null);
  const [totalAPagar, setTotalAPagar] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [showNovoAtendimento, setShowNovoAtendimento] = useState(false);

  const carregarIndicadores = async () => {
    setLoading(true);
    const [resAtend, resOS, resCob, resFluxo] = await Promise.all([
      apiRequest<Atendimento[]>('/atendimentos?status=TODOS'),
      apiRequest<OrdemServico[]>('/os'),
      apiRequest<Cobranca[]>('/cobrancas'),
      apiRequest<any>('/financeiro/fluxo-caixa'),
    ]);

    if (resAtend?.sucesso && Array.isArray(resAtend.dados)) setAtendimentos(resAtend.dados);
    if (resOS?.sucesso && Array.isArray(resOS.dados)) setOrdens(resOS.dados);
    if (resCob?.sucesso && Array.isArray(resCob.dados)) setCobrancas(resCob.dados);
    if (resFluxo?.sucesso && resFluxo.dados?.resumo) {
      setSaldoCaixaReal(Number(resFluxo.dados.resumo.saldoCaixaReal || 0));
      setTotalAPagar(Number(resFluxo.dados.resumo.totalAPagar || 0));
    }

    setLoading(false);
  };

  useEffect(() => {
    carregarIndicadores();
  }, [planoAtivo, context.empresaId]);

  const countRecepcao = atendimentos.filter((a) => ['CONFIRMADO', 'RASCUNHO'].includes(a.status)).length;
  const countDiagnostico = atendimentos.filter((a) => a.status === 'EM_DIAGNOSTICO').length;
  const countOrcamento = atendimentos.filter((a) =>
    ['ORCAMENTO_PENDENTE', 'AGUARDANDO_APROVACAO'].includes(a.status)
  ).length;
  const countExecucao = atendimentos.filter((a) => a.status === 'EM_EXECUCAO').length;
  const countInspecao = atendimentos.filter((a) => a.status === 'AGUARDANDO_INSPECAO').length;
  const countProntos = atendimentos.filter((a) => a.status === 'PRONTO_PARA_ENTREGA').length;
  const countEntregues = atendimentos.filter((a) => a.status === 'ENTREGUE').length;

  const noPatioAtivos =
    countRecepcao + countDiagnostico + countOrcamento + countExecucao + countInspecao + countProntos;
  const osEmAndamento = ordens.filter((o) => o.status !== 'CONCLUIDA' && o.status !== 'CANCELADA').length;
  const totalRecebido = cobrancas.reduce((acc, c) => acc + Number(c.valorRecebido || 0), 0);
  const totalAReceber = cobrancas.reduce((acc, c) => acc + Number(c.saldoDevedor || 0), 0);

  const atendimentosRecentes = atendimentos.filter((a) => a.status !== 'ENTREGUE').slice(0, 6);
  const primeiroNome = context.nomeUsuario.trim().split(' ')[0] || context.nomeUsuario;

  const formatBRL = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  const etapasFluxo = [
    { label: 'Recepção', count: countRecepcao, cor: '#0ea5e9', icon: <ClipboardList size={15} color="#0ea5e9" /> },
    { label: 'Diagnóstico', count: countDiagnostico, cor: '#8b5cf6', icon: <Stethoscope size={15} color="#8b5cf6" /> },
    { label: 'Orçamento', count: countOrcamento, cor: '#f59e0b', icon: <FileSpreadsheet size={15} color="#f59e0b" /> },
    { label: 'Execução', count: countExecucao, cor: '#3b82f6', icon: <Wrench size={15} color="#3b82f6" /> },
    { label: 'Inspeção', count: countInspecao, cor: '#ec4899', icon: <ShieldCheck size={15} color="#ec4899" /> },
    { label: 'Pronto', count: countProntos, cor: '#10b981', icon: <CheckCircle2 size={15} color="#10b981" /> },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Faixa Minimalista de Boas-Vindas & Ação Principal (sem duplicar logo/nome do Header) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '2px 2px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '1.28rem', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
              Olá, {primeiroNome}
            </h1>
            <span className={`badge ${infoPlano.badgeCor}`} style={{ fontSize: '0.68rem', padding: '2px 8px' }}>
              {infoPlano.nome}
            </span>
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Visão geral do pátio, ordens de serviço e caixa de hoje.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            onClick={carregarIndicadores}
            className="btn btn-secondary"
            title="Atualizar indicadores"
            style={{ padding: '8px 10px' }}
          >
            <RefreshCw size={15} />
          </button>

          <button
            type="button"
            onClick={() => onNavegarAba('ATENDIMENTOS')}
            className="btn btn-secondary"
            style={{ padding: '8px 14px', fontSize: '0.84rem', fontWeight: 600 }}
          >
            <ClipboardList size={15} color="var(--primary)" /> Abrir Kanban
          </button>

          <button
            type="button"
            onClick={() => setShowNovoAtendimento(true)}
            className="btn btn-primary"
            title="Atalho: F2"
            style={{ padding: '8px 16px', fontWeight: 700, fontSize: '0.86rem' }}
          >
            <ClipboardPlus size={16} /> + Novo Atendimento
          </button>
        </div>
      </div>

      {/* 4 Indicadores Essenciais */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '12px',
        }}
      >
        <div
          className="glass-panel"
          onClick={() => onNavegarAba('ATENDIMENTOS')}
          style={{ padding: '16px 18px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '14px' }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '11px',
              background: 'rgba(14, 165, 233, 0.14)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Car size={21} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>No Pátio</div>
            <div style={{ fontSize: '1.42rem', fontWeight: 800, lineHeight: 1.2 }}>{noPatioAtivos}</div>
            <div style={{ fontSize: '0.71rem', color: 'var(--text-dim)', marginTop: '1px' }}>
              {countEntregues} entregue(s)
            </div>
          </div>
        </div>

        <div
          className="glass-panel"
          onClick={() => onNavegarAba('ORDENS_SERVICO')}
          style={{ padding: '16px 18px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '14px' }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '11px',
              background: 'rgba(245, 158, 11, 0.14)',
              color: 'var(--accent-amber)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Wrench size={21} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>OS Abertas</div>
            <div style={{ fontSize: '1.42rem', fontWeight: 800, color: 'var(--accent-amber)', lineHeight: 1.2 }}>
              {osEmAndamento}
            </div>
            <div style={{ fontSize: '0.71rem', color: 'var(--text-dim)', marginTop: '1px' }}>
              {ordens.length} no histórico
            </div>
          </div>
        </div>

        <div
          className="glass-panel"
          onClick={() => onNavegarAba('ATENDIMENTOS')}
          style={{ padding: '16px 18px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '14px' }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '11px',
              background: 'rgba(16, 185, 129, 0.14)',
              color: 'var(--accent-green)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <CheckCircle2 size={21} />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Prontos p/ Retirada</div>
            <div style={{ fontSize: '1.42rem', fontWeight: 800, color: 'var(--accent-green)', lineHeight: 1.2 }}>
              {countProntos}
            </div>
            <div style={{ fontSize: '0.71rem', color: 'var(--text-dim)', marginTop: '1px' }}>
              {countInspecao} em inspeção
            </div>
          </div>
        </div>

        <div
          className="glass-panel"
          onClick={() => onNavegarAba('FINANCEIRO')}
          style={{ padding: '16px 18px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '14px' }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '11px',
              background: 'rgba(139, 92, 246, 0.14)',
              color: 'var(--accent-purple)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <DollarSign size={21} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Saldo de Caixa</div>
            <div
              style={{
                fontSize: '1.26rem',
                fontWeight: 800,
                color: (saldoCaixaReal ?? totalRecebido) >= 0 ? 'var(--accent-green)' : '#ef4444',
                lineHeight: 1.2,
              }}
            >
              {formatBRL(saldoCaixaReal ?? totalRecebido)}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '1px' }}>
              Receber: <strong style={{ color: totalAReceber > 0 ? 'var(--accent-amber)' : 'inherit' }}>{formatBRL(totalAReceber)}</strong>
              {totalAPagar > 0 && (
                <>
                  {' '}• Pagar: <strong style={{ color: '#ef4444' }}>{formatBRL(totalAPagar)}</strong>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Resumo Compacto das Etapas do Pátio */}
      <div className="glass-panel" style={{ padding: '14px 18px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
            flexWrap: 'wrap',
            gap: '6px',
          }}
        >
          <h3 style={{ fontSize: '0.92rem', fontWeight: 700, margin: 0 }}>Etapas do Pátio</h3>
          <button
            type="button"
            onClick={() => onNavegarAba('ATENDIMENTOS')}
            className="btn btn-secondary"
            style={{ fontSize: '0.74rem', padding: '5px 10px' }}
          >
            Ver Kanban <ArrowRight size={13} />
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
            gap: '8px',
          }}
        >
          {etapasFluxo.map((et) => (
            <div
              key={et.label}
              onClick={() => onNavegarAba('ATENDIMENTOS')}
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                borderLeft: `3px solid ${et.cor}`,
                borderRadius: 'var(--radius-sm)',
                padding: '10px 12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                {et.icon}
                <span style={{ fontSize: '0.78rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {et.label}
                </span>
              </div>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: et.cor }}>{et.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Serviços em Andamento no Pátio */}
      <div className="glass-panel" style={{ padding: '16px 18px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '12px',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0 }}>
            Em Andamento no Pátio ({atendimentosRecentes.length})
          </h3>
          <button
            type="button"
            onClick={() => onNavegarAba('ORDENS_SERVICO')}
            className="btn btn-secondary"
            style={{ fontSize: '0.74rem', padding: '5px 10px' }}
          >
            Todas as OS <ArrowRight size={13} />
          </button>
        </div>

        {loading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
            Carregando atendimentos...
          </div>
        ) : atendimentosRecentes.length === 0 ? (
          <div
            style={{
              padding: '28px',
              textAlign: 'center',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <p style={{ marginBottom: '10px', fontSize: '0.86rem' }}>
              Nenhum atendimento aberto no pátio no momento.
            </p>
            <button
              type="button"
              onClick={() => setShowNovoAtendimento(true)}
              className="btn btn-primary"
              style={{ fontSize: '0.82rem' }}
            >
              <ClipboardPlus size={15} /> Abrir Primeiro Atendimento
            </button>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: '10px',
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
                  padding: '12px 14px',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '0.88rem' }}>
                    {at.codigoFormatado}
                  </span>
                  <span className="badge badge-blue" style={{ fontSize: '0.66rem' }}>
                    {at.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                  {at.veiculo.placa.startsWith('SRV') ? '🛠️ ' : '🚗 '}
                  {at.veiculo.marca} {at.veiculo.modelo}{' '}
                  <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({at.veiculo.placa})</span>
                </div>

                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {at.cliente.nomeRazao}
                </div>

                <div
                  style={{
                    fontSize: '0.73rem',
                    color: 'var(--text-dim)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: '6px',
                    marginTop: '2px',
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
                      <span
                        className={`badge ${at.cobranca.status === 'LIQUIDADA' ? 'badge-green' : 'badge-amber'}`}
                        style={{ fontSize: '0.64rem' }}
                      >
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
