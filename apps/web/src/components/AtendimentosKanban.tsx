import React, { useState, useRef, useEffect } from 'react';
import {
  ClipboardList,
  Stethoscope,
  FileSpreadsheet,
  Wrench,
  ShieldCheck,
  CheckCircle2,
  Car,
  User,
  Clock,
  Gauge,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  ShieldAlert,
  DollarSign,
  AlertTriangle,
  Plus,
  MoveHorizontal,
  Camera,
} from 'lucide-react';
import { Atendimento } from '../types';

interface AtendimentosKanbanProps {
  atendimentos: Atendimento[];
  onAvancarStatus: (id: string, novoStatus: string) => Promise<void>;
  onAbrirDetalhes: (
    atendimento: Atendimento,
    subAba?:
      | 'FOTOS'
      | 'DIAGNOSTICO'
      | 'ORCAMENTOS'
      | 'APROVACAO'
      | 'ORDEM_SERVICO'
      | 'INSPECAO'
      | 'FINANCEIRO_ENTREGA'
      | 'COMPLEMENTOS_GARANTIA'
  ) => void;
  onNovoAtendimento: () => void;
  loading: boolean;
}

interface ColunaDef {
  id: string;
  titulo: string;
  subtitulo: string;
  icon: React.ReactNode;
  cor: string;
  corBorda: string;
  corBg: string;
  statusList: string[];
  targetStatus: string;
  subAbaRequerida?:
    | 'FOTOS'
    | 'DIAGNOSTICO'
    | 'ORCAMENTOS'
    | 'APROVACAO'
    | 'ORDEM_SERVICO'
    | 'INSPECAO'
    | 'FINANCEIRO_ENTREGA'
    | 'COMPLEMENTOS_GARANTIA';
}

const COLUNAS: ColunaDef[] = [
  {
    id: 'RECEPCAO',
    titulo: 'Recepção / Entrada',
    subtitulo: 'Check-in, vistoria e fotos',
    icon: <ClipboardList size={18} color="#0ea5e9" />,
    cor: '#0ea5e9',
    corBorda: 'rgba(14, 165, 233, 0.4)',
    corBg: 'rgba(14, 165, 233, 0.05)',
    statusList: ['CONFIRMADO', 'RASCUNHO'],
    targetStatus: 'CONFIRMADO',
    subAbaRequerida: 'FOTOS',
  },
  {
    id: 'DIAGNOSTICO',
    titulo: 'Diagnóstico Técnico',
    subtitulo: 'Laudo técnico e novas fotos',
    icon: <Stethoscope size={18} color="#8b5cf6" />,
    cor: '#8b5cf6',
    corBorda: 'rgba(139, 92, 246, 0.4)',
    corBg: 'rgba(139, 92, 246, 0.05)',
    statusList: ['EM_DIAGNOSTICO'],
    targetStatus: 'EM_DIAGNOSTICO',
    subAbaRequerida: 'DIAGNOSTICO',
  },
  {
    id: 'ORCAMENTO',
    titulo: 'Orçamento & Aprovação',
    subtitulo: 'Proposta, WhatsApp e decisão',
    icon: <FileSpreadsheet size={18} color="#f59e0b" />,
    cor: '#f59e0b',
    corBorda: 'rgba(245, 158, 11, 0.4)',
    corBg: 'rgba(245, 158, 11, 0.05)',
    statusList: ['ORCAMENTO_PENDENTE', 'AGUARDANDO_APROVACAO'],
    targetStatus: 'ORCAMENTO_PENDENTE',
    subAbaRequerida: 'ORCAMENTOS',
  },
  {
    id: 'EXECUCAO',
    titulo: 'Execução / Serviços',
    subtitulo: 'Mecânica, solda, bancada e peças',
    icon: <Wrench size={18} color="#3b82f6" />,
    cor: '#3b82f6',
    corBorda: 'rgba(59, 130, 246, 0.4)',
    corBg: 'rgba(59, 130, 246, 0.05)',
    statusList: ['EM_EXECUCAO'],
    targetStatus: 'EM_EXECUCAO',
    subAbaRequerida: 'ORDEM_SERVICO',
  },
  {
    id: 'INSPECAO',
    titulo: 'Inspeção de Qualidade',
    subtitulo: 'Teste final e conferência',
    icon: <ShieldCheck size={18} color="#ec4899" />,
    cor: '#ec4899',
    corBorda: 'rgba(236, 72, 153, 0.4)',
    corBg: 'rgba(236, 72, 153, 0.05)',
    statusList: ['AGUARDANDO_INSPECAO'],
    targetStatus: 'AGUARDANDO_INSPECAO',
    subAbaRequerida: 'INSPECAO',
  },
  {
    id: 'PRONTO',
    titulo: 'Pronto p/ Retirada',
    subtitulo: 'Cobrança e aguardando cliente',
    icon: <CheckCircle2 size={18} color="#10b981" />,
    cor: '#10b981',
    corBorda: 'rgba(16, 185, 129, 0.4)',
    corBg: 'rgba(16, 185, 129, 0.05)',
    statusList: ['PRONTO_PARA_ENTREGA'],
    targetStatus: 'PRONTO_PARA_ENTREGA',
    subAbaRequerida: 'FINANCEIRO_ENTREGA',
  },
  {
    id: 'ENTREGUE',
    titulo: 'Entregue / Concluído',
    subtitulo: 'Retirado pelo cliente',
    icon: <CheckCircle2 size={18} color="#14b8a6" />,
    cor: '#14b8a6',
    corBorda: 'rgba(20, 184, 166, 0.45)',
    corBg: 'rgba(20, 184, 166, 0.07)',
    statusList: ['ENTREGUE'],
    targetStatus: 'ENTREGUE',
    subAbaRequerida: 'FINANCEIRO_ENTREGA',
  },
];

export const AtendimentosKanban: React.FC<AtendimentosKanbanProps> = ({
  atendimentos,
  onAvancarStatus,
  onAbrirDetalhes,
  onNovoAtendimento,
  loading,
}) => {
  const [draggedAtend, setDraggedAtend] = useState<Atendimento | null>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<string | null>(null);
  const [mensagemRegra, setMensagemRegra] = useState<string | null>(null);

  // Dupla barra de rolagem (Topo e Rodapé sincronizados)
  const topScrollRef = useRef<HTMLDivElement>(null);
  const boardScrollRef = useRef<HTMLDivElement>(null);
  const [scrollWidthReal, setScrollWidthReal] = useState<number>(1950);
  const isSyncingTopRef = useRef<boolean>(false);
  const isSyncingBottomRef = useRef<boolean>(false);

  useEffect(() => {
    const updateScrollWidth = () => {
      if (boardScrollRef.current) {
        setScrollWidthReal(boardScrollRef.current.scrollWidth);
      }
    };

    updateScrollWidth();
    window.addEventListener('resize', updateScrollWidth);
    const timer = setTimeout(updateScrollWidth, 150);

    return () => {
      window.removeEventListener('resize', updateScrollWidth);
      clearTimeout(timer);
    };
  }, [atendimentos, loading]);

  const handleTopScroll = () => {
    if (isSyncingTopRef.current || !boardScrollRef.current || !topScrollRef.current) return;
    isSyncingBottomRef.current = true;
    boardScrollRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    requestAnimationFrame(() => {
      isSyncingBottomRef.current = false;
    });
  };

  const handleBoardScroll = () => {
    if (isSyncingBottomRef.current || !topScrollRef.current || !boardScrollRef.current) return;
    isSyncingTopRef.current = true;
    topScrollRef.current.scrollLeft = boardScrollRef.current.scrollLeft;
    requestAnimationFrame(() => {
      isSyncingTopRef.current = false;
    });
  };

  const handleDragStart = (e: React.DragEvent, atend: Atendimento) => {
    setDraggedAtend(atend);
    e.dataTransfer.setData('text/plain', atend.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedAtend(null);
    setDragOverColumnId(null);
  };

  const handleDragOver = (e: React.DragEvent, colId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumnId !== colId) {
      setDragOverColumnId(colId);
    }
  };

  const handleDragLeave = (e: React.DragEvent, colId: string) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    if (dragOverColumnId === colId) {
      setDragOverColumnId(null);
    }
  };

  const handleDrop = async (e: React.DragEvent, col: ColunaDef) => {
    e.preventDefault();
    setDragOverColumnId(null);

    if (!draggedAtend) return;

    // Se já está na mesma coluna, ignora
    if (col.statusList.includes(draggedAtend.status)) {
      setDraggedAtend(null);
      return;
    }

    const origemColIndex = COLUNAS.findIndex((c) => c.statusList.includes(draggedAtend.status));
    const destinoColIndex = COLUNAS.findIndex((c) => c.id === col.id);
    const isRetorno = destinoColIndex < origemColIndex;

    // Permite redirecionar o card para qualquer etapa anterior ou avançar livremente com registro em auditoria
    if (isRetorno) {
      await onAvancarStatus(draggedAtend.id, col.targetStatus);
      setMensagemRegra(
        `Atendimento ${draggedAtend.codigoFormatado} redirecionado para a etapa anterior: "${col.titulo}".`
      );
      setDraggedAtend(null);
      return;
    }

    // Avanço de etapa no Kanban: atualiza o status imediatamente e oferece abrir os detalhes quando aplicável
    await onAvancarStatus(draggedAtend.id, col.targetStatus);
    if (col.subAbaRequerida && (col.id === 'ORCAMENTO' || col.id === 'INSPECAO' || col.id === 'PRONTO' || col.id === 'ENTREGUE')) {
      setMensagemRegra(
        `Atendimento ${draggedAtend.codigoFormatado} movido para "${col.titulo}". Clique em "Detalhes" no card para preencher dados, enviar no WhatsApp ou registrar cobrança/entrega.`
      );
    }
    setDraggedAtend(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Alerta de Notificação de Regras da Esteira */}
      {mensagemRegra && (
        <div
          className="glass-panel"
          style={{
            padding: '12px 18px',
            background: 'rgba(14, 165, 233, 0.1)',
            border: '1px solid rgba(14, 165, 233, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            animation: 'fadeIn 0.3s ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AlertTriangle size={18} color="#38bdf8" />
            <span style={{ fontSize: '0.85rem', color: '#e0f2fe' }}>{mensagemRegra}</span>
          </div>
          <button
            onClick={() => setMensagemRegra(null)}
            className="btn btn-secondary"
            style={{ padding: '4px 10px', fontSize: '0.75rem' }}
          >
            Entendido
          </button>
        </div>
      )}

      {/* Barra de Rolagem Horizontal no Topo (Sincronizada com o Rodapé) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          background: 'var(--bg-card)',
          padding: '8px 14px',
          borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span
            style={{
              fontSize: '0.74rem',
              color: 'var(--primary)',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <MoveHorizontal size={14} />
            Navegação Horizontal Rápida (Topo & Rodapé Sincronizados)
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
            Rola horizontalmente todas as 7 etapas da esteira
          </span>
        </div>
        <div
          ref={topScrollRef}
          onScroll={handleTopScroll}
          className="kanban-top-scroll"
          style={{
            overflowX: 'auto',
            overflowY: 'hidden',
            height: '14px',
          }}
        >
          <div style={{ width: `${scrollWidthReal}px`, height: '1px' }} />
        </div>
      </div>

      {/* Quadro Kanban Horizontal com Scroll Suave no Rodapé */}
      <div
        ref={boardScrollRef}
        onScroll={handleBoardScroll}
        className="kanban-board-container"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(300px, 1fr))',
          gap: '14px',
          overflowX: 'auto',
          paddingBottom: '16px',
          alignItems: 'start',
        }}
      >
        {COLUNAS.map((col, colIndex) => {
          const cardsDaColuna = atendimentos.filter((at) => col.statusList.includes(at.status));
          const isOver = dragOverColumnId === col.id;
          const colAnterior = colIndex > 0 ? COLUNAS[colIndex - 1] : null;
          const colProxima = colIndex < COLUNAS.length - 1 ? COLUNAS[colIndex + 1] : null;

          return (
            <div
              key={col.id}
              onDragOver={(e) => handleDragOver(e, col.id)}
              onDragLeave={(e) => handleDragLeave(e, col.id)}
              onDrop={(e) => handleDrop(e, col)}
              className="kanban-column"
              style={{
                background: isOver ? 'var(--bg-card-hover)' : 'var(--bg-kanban-col)',
                border: isOver ? `2px dashed ${col.cor}` : `1px solid ${col.corBorda}`,
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                flexDirection: 'column',
                minHeight: '600px',
                transition: 'all 0.2s ease',
                boxShadow: isOver ? `0 0 24px ${col.corBg}` : 'var(--shadow-card)',
              }}
            >
              {/* Header da Coluna */}
              <div
                style={{
                  padding: '16px 14px',
                  borderBottom: '1px solid var(--border-subtle)',
                  background: col.corBg,
                  borderTopLeftRadius: 'var(--radius-md)',
                  borderTopRightRadius: 'var(--radius-md)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div
                    style={{
                      background: 'var(--bg-subtle)',
                      padding: '6px',
                      borderRadius: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {col.icon}
                  </div>
                  <div>
                    <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      {col.titulo}
                    </h3>
                    <p style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginTop: '1px' }}>
                      {col.subtitulo}
                    </p>
                  </div>
                </div>

                <span
                  style={{
                    background: col.cor,
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.75rem',
                    padding: '2px 8px',
                    borderRadius: '12px',
                    minWidth: '24px',
                    textAlign: 'center',
                  }}
                >
                  {cardsDaColuna.length}
                </span>
              </div>

              {/* Corpo da Coluna (Lista de Cards com Scroll Vertical Interno) */}
              <div
                className="kanban-column-cards"
                style={{
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  flex: 1,
                  overflowY: 'auto',
                  maxHeight: 'calc(100vh - 340px)',
                  minHeight: '380px',
                }}
              >
                {loading ? (
                  <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-dim)', fontSize: '0.8rem' }}>
                    Atualizando...
                  </div>
                ) : cardsDaColuna.length === 0 ? (
                  <div
                    style={{
                      padding: '30px 10px',
                      textAlign: 'center',
                      color: 'var(--text-dim)',
                      fontSize: '0.78rem',
                      border: '1px dashed rgba(255, 255, 255, 0.06)',
                      borderRadius: 'var(--radius-sm)',
                      background: 'rgba(255, 255, 255, 0.01)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span>Nenhum atendimento nesta etapa</span>
                    {col.id === 'RECEPCAO' && (
                      <button
                        onClick={onNovoAtendimento}
                        className="btn btn-secondary"
                        style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                      >
                        <Plus size={12} /> Novo Atendimento
                      </button>
                    )}
                  </div>
                ) : (
                  cardsDaColuna.map((atend) => {
                    const isDraggingThis = draggedAtend?.id === atend.id;
                    const temGarantia = atend.garantiaGerada || (atend.garantiasOrigem && atend.garantiasOrigem.length > 0);
                    const cobrancaStatus = atend.cobranca?.status;

                    return (
                      <div
                        key={atend.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, atend)}
                        onDragEnd={handleDragEnd}
                        className="kanban-card"
                        style={{
                          background: 'var(--bg-kanban-card)',
                          border: isDraggingThis
                            ? `2px solid ${col.cor}`
                            : '1px solid var(--border-subtle)',
                          borderRadius: 'var(--radius-sm)',
                          padding: '14px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px',
                          cursor: 'grab',
                          opacity: isDraggingThis ? 0.45 : 1,
                          transform: isDraggingThis ? 'scale(0.97)' : 'none',
                          transition: 'all 0.18s ease',
                          boxShadow: 'var(--shadow-card)',
                        }}
                      >
                        {/* Top: Código do Atendimento e Placa Padrão Mercosul */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span
                            style={{
                              fontSize: '0.88rem',
                              fontWeight: 800,
                              color: col.cor,
                              fontFamily: 'var(--font-heading)',
                            }}
                          >
                            {atend.codigoFormatado}
                          </span>

                          {/* Placa Mercosul ou Identificador de Objeto/Bancada */}
                          {atend.veiculo.placa.startsWith('SRV') ? (
                            <span
                              className="badge badge-amber"
                              style={{ fontSize: '0.68rem', padding: '3px 8px', fontWeight: 700 }}
                            >
                              🛠️ {atend.veiculo.placa}
                            </span>
                          ) : (
                            <div
                              style={{
                                display: 'inline-flex',
                                flexDirection: 'column',
                                background: '#ffffff',
                                border: '1.5px solid #1e3a8a',
                                borderRadius: '4px',
                                overflow: 'hidden',
                                boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                              }}
                            >
                              <div
                                style={{
                                  background: '#1e3a8a',
                                  color: '#ffffff',
                                  fontSize: '0.45rem',
                                  fontWeight: 900,
                                  textAlign: 'center',
                                  padding: '1px 4px',
                                  letterSpacing: '0.5px',
                                }}
                              >
                                BRASIL
                              </div>
                              <div
                                style={{
                                  color: '#111827',
                                  fontFamily: 'monospace',
                                  fontWeight: 900,
                                  fontSize: '0.74rem',
                                  padding: '0px 5px',
                                  letterSpacing: '1px',
                                  textAlign: 'center',
                                }}
                              >
                                {atend.veiculo.placa}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Veículo / Objeto & Cliente */}
                        <div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              fontSize: '0.88rem',
                              fontWeight: 700,
                              color: 'var(--text-main)',
                            }}
                          >
                            {atend.veiculo.placa.startsWith('SRV') ? (
                              <Wrench size={15} color="#f59e0b" />
                            ) : (
                              <Car size={15} color="var(--primary)" />
                            )}
                            {atend.veiculo.placa.startsWith('SRV')
                              ? atend.veiculo.modelo
                              : `${atend.veiculo.marca} ${atend.veiculo.modelo}`}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              fontSize: '0.76rem',
                              color: 'var(--text-muted)',
                              marginTop: '3px',
                            }}
                          >
                            <User size={13} />
                            {atend.cliente.nomeRazao}
                          </div>
                        </div>

                        {/* Queixa Resumida */}
                        <div
                          style={{
                            background: 'var(--bg-subtle)',
                            padding: '6px 8px',
                            borderRadius: '4px',
                            fontSize: '0.74rem',
                            color: 'var(--text-muted)',
                            lineHeight: 1.3,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            borderLeft: `2px solid ${col.cor}`,
                          }}
                        >
                          "{atend.queixaPrincipal}"
                        </div>

                        {/* Badges de Medição, Fotos & Financeiro */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                          {atend.medicao && !atend.veiculo.placa.startsWith('SRV') && (
                            <span
                              style={{
                                fontSize: '0.68rem',
                                background: 'var(--bg-subtle)',
                                color: 'var(--text-dim)',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '3px',
                              }}
                            >
                              <Gauge size={11} color="#38bdf8" />
                              {atend.medicao.quilometragem.toLocaleString()} km
                            </span>
                          )}

                          {atend.ordemServico && (
                            <span className="badge badge-blue" style={{ fontSize: '0.66rem', padding: '1px 6px' }}>
                              {atend.ordemServico.codigoFormatado}
                            </span>
                          )}

                          {(atend.fotosCount || 0) > 0 && (
                            <span
                              onClick={() => onAbrirDetalhes(atend, 'FOTOS')}
                              style={{
                                fontSize: '0.66rem',
                                background: 'var(--primary-glow)',
                                color: 'var(--primary)',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                              title="Ver fotos anexadas"
                            >
                              <Camera size={10} /> {atend.fotosCount}
                            </span>
                          )}

                          {(cobrancaStatus === 'LIQUIDADA' || cobrancaStatus === 'QUITADA') && (
                            <span className="badge badge-green" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                              <DollarSign size={10} /> Quitado
                            </span>
                          )}

                          {cobrancaStatus === 'PARCIALMENTE_LIQUIDADA' && (
                            <span className="badge badge-blue" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                              <DollarSign size={10} /> Parcial
                            </span>
                          )}

                          {cobrancaStatus === 'PENDENTE' && (
                            <span className="badge badge-amber" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                              <DollarSign size={10} /> A Receber
                            </span>
                          )}

                          {temGarantia && (
                            <span className="badge badge-purple" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                              <ShieldAlert size={10} /> Garantia
                            </span>
                          )}
                        </div>

                        {/* Footer do Card com Botões Bidirecionais (Voltar Etapa / Detalhes / Avançar) */}
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderTop: '1px solid var(--border-subtle)',
                            paddingTop: '8px',
                            marginTop: '2px',
                            gap: '4px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span
                            style={{
                              fontSize: '0.68rem',
                              color: 'var(--text-dim)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <Clock size={11} />
                            {new Date(atend.dataEntrada).toLocaleDateString('pt-BR')}
                          </span>

                          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                            {/* Botão Voltar para Etapa Anterior */}
                            {colAnterior && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onAvancarStatus(atend.id, colAnterior.targetStatus);
                                  setMensagemRegra(
                                    `${atend.codigoFormatado} retornou para "${colAnterior.titulo}".`
                                  );
                                }}
                                className="btn btn-secondary"
                                title={`Voltar para etapa anterior: ${colAnterior.titulo}`}
                                style={{
                                  padding: '4px 7px',
                                  fontSize: '0.7rem',
                                }}
                              >
                                <ArrowLeft size={12} />
                              </button>
                            )}

                            {/* Botão de Abrir Detalhes na Sub-Aba Correta */}
                            <button
                              type="button"
                              onClick={() => onAbrirDetalhes(atend, col.subAbaRequerida || 'DIAGNOSTICO')}
                              className="btn btn-secondary"
                              title="Abrir detalhes, fotos e fechamento"
                              style={{
                                padding: '4px 8px',
                                fontSize: '0.72rem',
                              }}
                            >
                              <ExternalLink size={12} /> Detalhes
                            </button>

                            {/* Botão de Avanço Rápido para Próxima Etapa */}
                            {colProxima && (
                              <button
                                type="button"
                                onClick={() => onAvancarStatus(atend.id, colProxima.targetStatus)}
                                className="btn btn-primary"
                                title={`Avançar para: ${colProxima.titulo}`}
                                style={{
                                  padding: col.id === 'PRONTO' ? '4px 9px' : '4px 7px',
                                  fontSize: '0.7rem',
                                  background: col.id === 'PRONTO' ? '#10b981' : undefined,
                                  borderColor: col.id === 'PRONTO' ? '#10b981' : undefined,
                                }}
                              >
                                {col.id === 'PRONTO' ? (
                                  <>
                                    <CheckCircle2 size={12} /> Entregue
                                  </>
                                ) : (
                                  <ArrowRight size={12} />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
