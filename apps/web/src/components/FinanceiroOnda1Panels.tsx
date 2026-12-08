import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Trash2,
  X,
  TrendingUp,
  TrendingDown,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Users,
  DollarSign,
  Calendar,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { DespesaPagar, FluxoCaixaData, ComissaoColaborador } from '../types';
import { apiRequest } from '../api';

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0));

const CATEGORIAS_DESPESA: Array<{ codigo: string; label: string }> = [
  { codigo: 'ALUGUEL', label: 'Aluguel / Condomínio' },
  { codigo: 'ENERGIA_AGUA', label: 'Energia, Água e Internet' },
  { codigo: 'FOLHA_PAGAMENTO', label: 'Folha / Salários / Pró-labore' },
  { codigo: 'COMISSAO', label: 'Comissões da Equipe' },
  { codigo: 'FORNECEDORES', label: 'Fornecedores / Peças' },
  { codigo: 'FERRAMENTAS', label: 'Ferramentas / Equipamentos' },
  { codigo: 'IMPOSTOS', label: 'Impostos / DAS / Contabilidade' },
  { codigo: 'MARKETING', label: 'Marketing / Anúncios' },
  { codigo: 'MANUTENCAO', label: 'Manutenção Predial / Oficina' },
  { codigo: 'OUTROS', label: 'Outras Despesas' },
];

const labelCategoria = (cod: string) =>
  CATEGORIAS_DESPESA.find((c) => c.codigo === cod)?.label || cod.replace(/_/g, ' ');

// =============================================================
// 1. PAINEL DE CONTAS A PAGAR / DESPESAS
// =============================================================
export const ContasPagarPanel: React.FC = () => {
  const [despesas, setDespesas] = useState<DespesaPagar[]>([]);
  const [resumo, setResumo] = useState({ totalPago: 0, totalPendente: 0, totalAtrasado: 0, totalGeral: 0 });
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('TODAS');
  const [filtroCat, setFiltroCat] = useState('TODAS');
  const [feedback, setFeedback] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);

  // Modal Nova Despesa
  const [modalNova, setModalNova] = useState(false);
  const [desc, setDesc] = useState('');
  const [categoria, setCategoria] = useState('ALUGUEL');
  const [fornecedor, setFornecedor] = useState('');
  const [valor, setValor] = useState<string>('');
  const [dataVencimento, setDataVencimento] = useState(() => new Date().toISOString().slice(0, 10));
  const [numParcelas, setNumParcelas] = useState(1);
  const [recorrente, setRecorrente] = useState(false);
  const [jaPaga, setJaPaga] = useState(false);
  const [meioPagamento, setMeioPagamento] = useState('PIX');
  const [obs, setObs] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Modal Baixar Pagamento
  const [despesaParaPagar, setDespesaParaPagar] = useState<DespesaPagar | null>(null);
  const [meioBaixa, setMeioBaixa] = useState('PIX');
  const [dataBaixa, setDataBaixa] = useState(() => new Date().toISOString().slice(0, 10));
  const [baixando, setBaixando] = useState(false);

  const carregarDespesas = async () => {
    setLoading(true);
    let url = `/despesas?status=${filtroStatus}&categoria=${filtroCat}`;
    if (busca.trim()) url += `&q=${encodeURIComponent(busca.trim())}`;
    const res = await apiRequest<DespesaPagar[]>(url);
    if (res.sucesso && Array.isArray(res.dados)) {
      setDespesas(res.dados);
      if ((res as any).resumo) setResumo((res as any).resumo);
    }
    setLoading(false);
  };

  useEffect(() => {
    carregarDespesas();
  }, [filtroStatus, filtroCat, busca]);

  const handleCriarDespesa = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setFeedback(null);

    const res = await apiRequest('/despesas', {
      method: 'POST',
      body: JSON.stringify({
        descricao: desc,
        categoria,
        fornecedorNome: fornecedor || undefined,
        valor: Number(valor),
        dataVencimento,
        numeroParcelas: Number(numParcelas) || 1,
        recorrente,
        jaPaga,
        meioPagamento: jaPaga ? meioPagamento : undefined,
        observacoes: obs || undefined,
      }),
    });

    setSalvando(false);
    if (res.sucesso) {
      setModalNova(false);
      setDesc('');
      setFornecedor('');
      setValor('');
      setNumParcelas(1);
      setRecorrente(false);
      setJaPaga(false);
      setObs('');
      setFeedback({ tipo: 'sucesso', texto: res.mensagem || 'Despesa lançada com sucesso!' });
      carregarDespesas();
    } else {
      setFeedback({ tipo: 'erro', texto: res.mensagem || 'Não foi possível lançar a despesa.' });
    }
  };

  const handleConfirmarBaixa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!despesaParaPagar) return;
    setBaixando(true);
    const res = await apiRequest(`/despesas/${despesaParaPagar.id}/pagar`, {
      method: 'PATCH',
      body: JSON.stringify({ meioPagamento: meioBaixa, dataPagamento: dataBaixa }),
    });
    setBaixando(false);
    if (res.sucesso) {
      setDespesaParaPagar(null);
      setFeedback({ tipo: 'sucesso', texto: res.mensagem || 'Despesa marcada como paga!' });
      carregarDespesas();
    } else {
      setFeedback({ tipo: 'erro', texto: res.mensagem || 'Falha ao confirmar pagamento.' });
    }
  };

  const handleExcluir = async (d: DespesaPagar) => {
    if (!window.confirm(`Excluir a despesa ${d.codigoFormatado} (${d.descricao})?`)) return;
    const res = await apiRequest(`/despesas/${d.id}`, { method: 'DELETE' });
    if (res.sucesso) {
      setFeedback({ tipo: 'sucesso', texto: 'Despesa removida.' });
      carregarDespesas();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* KPIs Contas a Pagar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
        <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Clock size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Total a Pagar (Pendente)</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#f59e0b' }}>{fmtBRL(resumo.totalPendente)}</div>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <AlertTriangle size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Contas Vencidas / Atrasadas</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: resumo.totalAtrasado > 0 ? '#ef4444' : 'inherit' }}>
              {fmtBRL(resumo.totalAtrasado)}
            </div>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Despesas Já Pagas</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#10b981' }}>{fmtBRL(resumo.totalPago)}</div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            background: feedback.tipo === 'sucesso' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
            border: `1px solid ${feedback.tipo === 'sucesso' ? '#10b981' : '#ef4444'}`,
            color: feedback.tipo === 'sucesso' ? '#10b981' : '#f87171',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.84rem',
          }}
        >
          <span>{feedback.texto}</span>
          <button onClick={() => setFeedback(null)} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* Barra de Filtros + Nova Despesa */}
      <div className="glass-panel" style={{ padding: '14px 16px', display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '200px' }}>
          <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Buscar despesa, fornecedor ou código..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="input-field"
            style={{ paddingLeft: '32px' }}
          />
        </div>

        <select value={filtroCat} onChange={(e) => setFiltroCat(e.target.value)} className="input-field" style={{ width: 'auto', minWidth: '170px' }}>
          <option value="TODAS">Todas as Categorias</option>
          {CATEGORIAS_DESPESA.map((c) => (
            <option key={c.codigo} value={c.codigo}>
              {c.label}
            </option>
          ))}
        </select>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {['TODAS', 'PENDENTE', 'ATRASADA', 'PAGA'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFiltroStatus(st)}
              className={`btn ${filtroStatus === st ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '7px 10px', fontSize: '0.76rem' }}
            >
              {st === 'TODAS' ? 'Todas' : st}
            </button>
          ))}
        </div>

        <button type="button" onClick={() => setModalNova(true)} className="btn btn-primary" style={{ padding: '8px 14px', fontSize: '0.8rem' }}>
          <Plus size={15} /> Nova Despesa / Conta a Pagar
        </button>
      </div>

      {/* Tabela de Contas a Pagar */}
      <div className="glass-panel" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.02)' }}>
                <th style={{ padding: '12px 14px', color: 'var(--text-muted)' }}>CÓDIGO</th>
                <th style={{ padding: '12px 14px', color: 'var(--text-muted)' }}>DESCRIÇÃO / FORNECEDOR</th>
                <th style={{ padding: '12px 14px', color: 'var(--text-muted)' }}>CATEGORIA</th>
                <th style={{ padding: '12px 14px', color: 'var(--text-muted)' }}>VENCIMENTO</th>
                <th style={{ padding: '12px 14px', color: 'var(--text-muted)' }}>VALOR</th>
                <th style={{ padding: '12px 14px', color: 'var(--text-muted)' }}>STATUS</th>
                <th style={{ padding: '12px 14px', color: 'var(--text-muted)', textAlign: 'right' }}>AÇÕES</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    Carregando contas a pagar...
                  </td>
                </tr>
              ) : despesas.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    Nenhuma despesa cadastrada. Clique em "Nova Despesa / Conta a Pagar" para lançar aluguel, luz, fornecedores ou folha.
                  </td>
                </tr>
              ) : (
                despesas.map((d) => (
                  <tr key={d.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--primary)' }}>{d.codigoFormatado}</td>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 600 }}>{d.descricao}</div>
                      {d.fornecedorNome && <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{d.fornecedorNome}</div>}
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <span className="badge badge-gray" style={{ fontSize: '0.7rem' }}>
                        {labelCategoria(d.categoria)}
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px', color: d.status === 'ATRASADA' ? '#ef4444' : 'var(--text-muted)', fontWeight: d.status === 'ATRASADA' ? 700 : 400 }}>
                      {new Date(d.dataVencimento).toLocaleDateString('pt-BR')}
                    </td>
                    <td style={{ padding: '12px 14px', fontWeight: 700 }}>{fmtBRL(d.valor)}</td>
                    <td style={{ padding: '12px 14px' }}>
                      <span className={`badge ${d.status === 'PAGA' ? 'badge-green' : d.status === 'ATRASADA' ? 'badge-red' : 'badge-amber'}`}>
                        {d.status}
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        {d.status !== 'PAGA' && (
                          <button
                            type="button"
                            onClick={() => {
                              setDespesaParaPagar(d);
                              setMeioBaixa('PIX');
                              setDataBaixa(new Date().toISOString().slice(0, 10));
                            }}
                            className="btn btn-primary"
                            style={{ padding: '5px 10px', fontSize: '0.74rem', background: '#10b981', borderColor: '#10b981' }}
                          >
                            <CheckCircle2 size={13} /> Pagar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleExcluir(d)}
                          className="btn btn-secondary"
                          style={{ padding: '5px 8px', color: '#ef4444' }}
                          title="Excluir despesa"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Nova Despesa */}
      {modalNova && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
          <div className="glass-panel" style={{ maxWidth: '560px', width: '100%', padding: '24px', background: 'var(--bg-surface)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.12rem', fontWeight: 800 }}>Nova Despesa / Conta a Pagar</h3>
              <button onClick={() => setModalNova(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCriarDespesa} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label className="input-label">Descrição da Despesa *</label>
                <input type="text" required value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ex: Aluguel do galpão, Conta de energia, Compra de eletrodos..." className="input-field" />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="input-label">Categoria</label>
                  <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className="input-field">
                    {CATEGORIAS_DESPESA.map((c) => (
                      <option key={c.codigo} value={c.codigo}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="input-label">Fornecedor / Beneficiário</label>
                  <input type="text" value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} placeholder="Ex: Imobiliária, Distribuidora..." className="input-field" />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="input-label">Valor Total (R$) *</label>
                  <input type="number" step="0.01" min="0.01" required value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" className="input-field" />
                </div>
                <div>
                  <label className="input-label">1º Vencimento *</label>
                  <input type="date" required value={dataVencimento} onChange={(e) => setDataVencimento(e.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="input-label">Parcelas (Mensais)</label>
                  <input type="number" min="1" max="24" value={numParcelas} onChange={(e) => setNumParcelas(Number(e.target.value))} className="input-field" />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', padding: '8px 0' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={recorrente} onChange={(e) => setRecorrente(e.target.checked)} /> Despesa fixa mensal
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', cursor: 'pointer', color: '#10b981', fontWeight: 600 }}>
                  <input type="checkbox" checked={jaPaga} onChange={(e) => setJaPaga(e.target.checked)} /> Já foi paga hoje (baixar agora)
                </label>
              </div>

              {jaPaga && (
                <div>
                  <label className="input-label">Meio de Pagamento</label>
                  <select value={meioPagamento} onChange={(e) => setMeioPagamento(e.target.value)} className="input-field">
                    <option value="PIX">PIX</option>
                    <option value="TRANSFERENCIA">Transferência / TED</option>
                    <option value="BOLETO">Boleto Bancário</option>
                    <option value="DINHEIRO">Dinheiro / Caixa</option>
                    <option value="CARTAO_DEBITO">Cartão Débito</option>
                    <option value="CARTAO_CREDITO">Cartão Crédito</option>
                  </select>
                </div>
              )}

              <div>
                <label className="input-label">Observações (Opcional)</label>
                <input type="text" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Número do documento, referência..." className="input-field" />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button type="button" onClick={() => setModalNova(false)} className="btn btn-secondary">
                  Cancelar
                </button>
                <button type="submit" disabled={salvando} className="btn btn-primary">
                  {salvando ? 'Salvando...' : 'Salvar Despesa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirmar Pagamento */}
      {despesaParaPagar && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}>
          <div className="glass-panel" style={{ maxWidth: '420px', width: '100%', padding: '22px', background: 'var(--bg-surface)' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: '6px' }}>Confirmar Pagamento</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
              {despesaParaPagar.codigoFormatado} — <strong>{despesaParaPagar.descricao}</strong> ({fmtBRL(despesaParaPagar.valor)})
            </p>
            <form onSubmit={handleConfirmarBaixa} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label className="input-label">Data do Pagamento</label>
                <input type="date" required value={dataBaixa} onChange={(e) => setDataBaixa(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="input-label">Meio de Pagamento</label>
                <select value={meioBaixa} onChange={(e) => setMeioBaixa(e.target.value)} className="input-field">
                  <option value="PIX">PIX</option>
                  <option value="BOLETO">Boleto Bancário</option>
                  <option value="TRANSFERENCIA">Transferência / TED</option>
                  <option value="DINHEIRO">Dinheiro / Caixa</option>
                  <option value="CARTAO_DEBITO">Cartão Débito</option>
                  <option value="CARTAO_CREDITO">Cartão Crédito</option>
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button type="button" onClick={() => setDespesaParaPagar(null)} className="btn btn-secondary">
                  Cancelar
                </button>
                <button type="submit" disabled={baixando} className="btn btn-primary" style={{ background: '#10b981', borderColor: '#10b981' }}>
                  {baixando ? 'Confirmando...' : 'Confirmar Pagamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// =============================================================
// 2. PAINEL DE FLUXO DE CAIXA COMPLETO (ENTRADAS VS. SAÍDAS)
// =============================================================
export const FluxoCaixaPanel: React.FC = () => {
  const [dados, setDados] = useState<FluxoCaixaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');

  const carregarFluxo = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (dataInicio) params.set('dataInicio', dataInicio);
    if (dataFim) params.set('dataFim', dataFim);
    const q = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest<FluxoCaixaData>(`/financeiro/fluxo-caixa${q}`);
    if (res.sucesso && res.dados) {
      setDados(res.dados);
    }
    setLoading(false);
  };

  useEffect(() => {
    carregarFluxo();
  }, [dataInicio, dataFim]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Filtro de Período */}
      <div className="glass-panel" style={{ padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>Fluxo de Caixa Real (Entradas vs. Saídas)</h3>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Visão consolidada de recebimentos de OS, vendas de balcão e contas pagas da oficina.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <Calendar size={15} color="var(--primary)" />
          <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className="input-field" style={{ width: 'auto' }} />
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>até</span>
          <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className="input-field" style={{ width: 'auto' }} />
          {(dataInicio || dataFim) && (
            <button
              type="button"
              onClick={() => {
                setDataInicio('');
                setDataFim('');
              }}
              className="btn btn-secondary"
              style={{ padding: '7px 10px', fontSize: '0.76rem' }}
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      {loading || !dados ? (
        <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
          Consolidando fluxo de caixa...
        </div>
      ) : (
        <>
          {/* 4 KPIs de Caixa */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <TrendingUp size={21} />
              </div>
              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Total de Entradas (Recebido)</div>
                <div style={{ fontSize: '1.22rem', fontWeight: 800, color: '#10b981' }}>
                  {fmtBRL(dados.resumo.totalEntradasRealizadas)}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
                  OS: {fmtBRL(dados.resumo.totalRecebidoOS)} • Balcão: {fmtBRL(dados.resumo.totalVendasBalcao)}
                </div>
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <TrendingDown size={21} />
              </div>
              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Total de Saídas (Despesas Pagas)</div>
                <div style={{ fontSize: '1.22rem', fontWeight: 800, color: '#ef4444' }}>
                  {fmtBRL(dados.resumo.totalSaidasPagas)}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
                  A pagar pendente: {fmtBRL(dados.resumo.totalAPagar)}
                </div>
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(14, 165, 233, 0.15)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Wallet size={21} />
              </div>
              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Saldo Líquido Real de Caixa</div>
                <div style={{ fontSize: '1.22rem', fontWeight: 800, color: dados.resumo.saldoCaixaReal >= 0 ? '#10b981' : '#ef4444' }}>
                  {fmtBRL(dados.resumo.saldoCaixaReal)}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>Entradas − Saídas realizadas</div>
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(139, 92, 246, 0.15)', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <DollarSign size={21} />
              </div>
              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Saldo Projetado Futuro</div>
                <div style={{ fontSize: '1.22rem', fontWeight: 800, color: dados.resumo.saldoProjetado >= 0 ? 'var(--primary)' : '#ef4444' }}>
                  {fmtBRL(dados.resumo.saldoProjetado)}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
                  + {fmtBRL(dados.resumo.totalAReceber)} a receber
                </div>
              </div>
            </div>
          </div>

          {/* Despesas por Categoria */}
          {dados.despesasPorCategoria.length > 0 && (
            <div className="glass-panel" style={{ padding: '18px' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '12px' }}>Distribuição de Despesas Pagas por Categoria</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {dados.despesasPorCategoria.map((item) => {
                  const pct =
                    dados.resumo.totalSaidasPagas > 0
                      ? Math.round((item.valor / dados.resumo.totalSaidasPagas) * 100)
                      : 0;
                  return (
                    <div key={item.categoria}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '4px' }}>
                        <span>{labelCategoria(item.categoria)}</span>
                        <strong>
                          {fmtBRL(item.valor)} ({pct}%)
                        </strong>
                      </div>
                      <div style={{ height: '7px', borderRadius: '4px', background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: '#ef4444' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Extrato Cronológico Unificado */}
          <div className="glass-panel" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)', fontWeight: 700, fontSize: '0.94rem' }}>
              Extrato Unificado de Movimentações ({dados.movimentacoes.length})
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.02)' }}>
                    <th style={{ padding: '10px 14px', color: 'var(--text-muted)' }}>DATA</th>
                    <th style={{ padding: '10px 14px', color: 'var(--text-muted)' }}>TIPO</th>
                    <th style={{ padding: '10px 14px', color: 'var(--text-muted)' }}>DOCUMENTO</th>
                    <th style={{ padding: '10px 14px', color: 'var(--text-muted)' }}>DESCRIÇÃO</th>
                    <th style={{ padding: '10px 14px', color: 'var(--text-muted)' }}>MEIO</th>
                    <th style={{ padding: '10px 14px', color: 'var(--text-muted)', textAlign: 'right' }}>VALOR</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.movimentacoes.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)' }}>
                        Nenhuma movimentação financeira registrada no período selecionado.
                      </td>
                    </tr>
                  ) : (
                    dados.movimentacoes.map((m) => (
                      <tr key={m.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '10px 14px', color: 'var(--text-muted)' }}>
                          {new Date(m.data).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <span className={`badge ${m.tipo === 'ENTRADA' ? 'badge-green' : 'badge-red'}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            {m.tipo === 'ENTRADA' ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
                            {m.tipo}
                          </span>
                        </td>
                        <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--primary)' }}>{m.codigo}</td>
                        <td style={{ padding: '10px 14px' }}>{m.descricao}</td>
                        <td style={{ padding: '10px 14px' }}>
                          <span className="badge badge-blue" style={{ fontSize: '0.68rem' }}>
                            {m.meioPagamento.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800, color: m.tipo === 'ENTRADA' ? '#10b981' : '#ef4444' }}>
                          {m.tipo === 'ENTRADA' ? '+' : '-'} {fmtBRL(m.valor)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

// =============================================================
// 3. PAINEL DE COMISSÕES DE MECÂNICOS / EQUIPE
// =============================================================
export const ComissoesEquipePanel: React.FC = () => {
  const [lista, setLista] = useState<ComissaoColaborador[]>([]);
  const [resumo, setResumo] = useState({ totalComissoes: 0, totalOSConcluidas: 0 });
  const [loading, setLoading] = useState(true);
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [expandidoId, setExpandidoId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);

  const carregarComissoes = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (dataInicio) params.set('dataInicio', dataInicio);
    if (dataFim) params.set('dataFim', dataFim);
    const q = params.toString() ? `?${params.toString()}` : '';
    const res = await apiRequest<ComissaoColaborador[]>(`/financeiro/comissoes${q}`);
    if (res.sucesso && Array.isArray(res.dados)) {
      setLista(res.dados);
      if ((res as any).resumo) setResumo((res as any).resumo);
    }
    setLoading(false);
  };

  useEffect(() => {
    carregarComissoes();
  }, [dataInicio, dataFim]);

  const handleLancarComissaoNoPagar = async (colab: ComissaoColaborador) => {
    if (colab.valorComissao <= 0) return;
    const referencia =
      dataInicio || dataFim
        ? `${dataInicio || '...'} a ${dataFim || 'hoje'}`
        : new Date().toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' });
    const res = await apiRequest('/financeiro/comissoes/lancar-despesa', {
      method: 'POST',
      body: JSON.stringify({
        nomeColaborador: colab.nome,
        valor: colab.valorComissao,
        referencia,
      }),
    });
    if (res.sucesso) {
      setFeedback({ tipo: 'sucesso', texto: res.mensagem || 'Comissão lançada no Contas a Pagar!' });
    } else {
      setFeedback({ tipo: 'erro', texto: res.mensagem || 'Falha ao lançar comissão.' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={18} color="var(--primary)" /> Apuração de Comissões da Equipe Técnica
          </h3>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Calculado automaticamente sobre a mão de obra das OS concluídas. Defina o % de cada colaborador em <strong>Minha Oficina & Equipe</strong>.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className="input-field" style={{ width: 'auto' }} />
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>até</span>
          <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className="input-field" style={{ width: 'auto' }} />
          <span className="badge badge-green" style={{ padding: '6px 12px', fontSize: '0.82rem' }}>
            Total Comissões: <strong>{fmtBRL(resumo.totalComissoes)}</strong> ({resumo.totalOSConcluidas} OS)
          </span>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            background: feedback.tipo === 'sucesso' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
            border: `1px solid ${feedback.tipo === 'sucesso' ? '#10b981' : '#ef4444'}`,
            color: feedback.tipo === 'sucesso' ? '#10b981' : '#f87171',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.84rem',
          }}
        >
          <span>{feedback.texto}</span>
          <button onClick={() => setFeedback(null)} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}>
            <X size={15} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="glass-panel" style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
          Apurando comissões da equipe...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {lista.map((colab) => {
            const aberto = expandidoId === colab.usuarioId;
            return (
              <div key={colab.usuarioId} className="glass-panel" style={{ padding: '16px 20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1rem' }}>{colab.nome}</strong>
                      <span className="badge badge-purple" style={{ fontSize: '0.7rem' }}>
                        {colab.perfis.join(', ')}
                      </span>
                      <span className={`badge ${colab.percentualComissao > 0 ? 'badge-green' : 'badge-gray'}`} style={{ fontSize: '0.72rem' }}>
                        Comissão: {colab.percentualComissao}%
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      OS Concluídas: <strong>{colab.qtdOS}</strong> • Base de Serviços: <strong>{fmtBRL(colab.baseServicos)}</strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>COMISSÃO APURADA</div>
                      <div style={{ fontSize: '1.15rem', fontWeight: 800, color: colab.valorComissao > 0 ? '#10b981' : 'var(--text-muted)' }}>
                        {fmtBRL(colab.valorComissao)}
                      </div>
                    </div>

                    {colab.valorComissao > 0 && (
                      <button
                        type="button"
                        onClick={() => handleLancarComissaoNoPagar(colab)}
                        className="btn btn-primary"
                        style={{ padding: '7px 12px', fontSize: '0.76rem' }}
                      >
                        <DollarSign size={14} /> Lançar no Contas a Pagar
                      </button>
                    )}

                    {colab.itens.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandidoId(aberto ? null : colab.usuarioId)}
                        className="btn btn-secondary"
                        style={{ padding: '7px 10px', fontSize: '0.76rem' }}
                      >
                        {aberto ? <ChevronUp size={14} /> : <ChevronDown size={14} />} Detalhar ({colab.itens.length})
                      </button>
                    )}
                  </div>
                </div>

                {aberto && colab.itens.length > 0 && (
                  <div style={{ marginTop: '14px', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px', overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                          <th style={{ padding: '6px 8px' }}>OS</th>
                          <th style={{ padding: '6px 8px' }}>CLIENTE / VEÍCULO</th>
                          <th style={{ padding: '6px 8px' }}>CONCLUSÃO</th>
                          <th style={{ padding: '6px 8px' }}>BASE SERVIÇOS</th>
                          <th style={{ padding: '6px 8px' }}>FINANCEIRO</th>
                          <th style={{ padding: '6px 8px', textAlign: 'right' }}>COMISSÃO</th>
                        </tr>
                      </thead>
                      <tbody>
                        {colab.itens.map((it, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                            <td style={{ padding: '6px 8px', fontWeight: 700, color: 'var(--primary)' }}>{it.osCodigo}</td>
                            <td style={{ padding: '6px 8px' }}>
                              {it.cliente} — <span style={{ color: 'var(--text-muted)' }}>{it.veiculo}</span>
                            </td>
                            <td style={{ padding: '6px 8px', color: 'var(--text-muted)' }}>
                              {it.dataConclusao ? new Date(it.dataConclusao).toLocaleDateString('pt-BR') : '-'}
                            </td>
                            <td style={{ padding: '6px 8px' }}>{fmtBRL(it.baseCalculo)}</td>
                            <td style={{ padding: '6px 8px' }}>
                              <span className={`badge ${it.statusFinanceiro === 'LIQUIDADA' ? 'badge-green' : 'badge-amber'}`} style={{ fontSize: '0.66rem' }}>
                                {it.statusFinanceiro}
                              </span>
                            </td>
                            <td style={{ padding: '6px 8px', textAlign: 'right', fontWeight: 700, color: '#10b981' }}>
                              {fmtBRL(it.comissaoGerada)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
