import React, { useState, useEffect } from 'react';
import { Wrench, Plus, Search, Trash2, Clock, CheckCircle2, X } from 'lucide-react';
import { ServicoCatalogo } from '../types';
import { apiRequest } from '../api';
import {
  CATEGORIAS_SERVICO_LABEL,
  obterCatalogoServicos,
  salvarCatalogoServicos,
} from './CatalogoServicosModal';

export const CatalogoServicosTab: React.FC = () => {
  const [servicos, setServicos] = useState<ServicoCatalogo[]>(() => obterCatalogoServicos());
  const [busca, setBusca] = useState('');
  const [filtroCat, setFiltroCat] = useState<string>('TODAS');
  const [criandoNovo, setCriandoNovo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form Novo Serviço
  const [novoNome, setNovoNome] = useState('');
  const [novaCat, setNovaCat] = useState<ServicoCatalogo['categoria']>('SOLDA_SERRALHERIA');
  const [novoValor, setNovoValor] = useState<number>(50);
  const [novoTempo, setNovoTempo] = useState<number>(30);
  const [novaDesc, setNovaDesc] = useState('');

  const carregarCatalogo = async () => {
    setLoading(true);
    const res = await apiRequest<ServicoCatalogo[]>('/os/catalogo-servicos');
    if (res.sucesso && Array.isArray(res.dados) && res.dados.length > 0) {
      setServicos(res.dados);
      salvarCatalogoServicos(res.dados);
    }
    setLoading(false);
  };

  useEffect(() => {
    carregarCatalogo();
  }, []);

  const handleCriarServico = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoNome.trim()) return;

    const proximoNum = servicos.length + 1;
    const codigoGerado = `SRV-${String(proximoNum).padStart(3, '0')}`;

    const res = await apiRequest<ServicoCatalogo>('/os/catalogo-servicos', {
      method: 'POST',
      body: JSON.stringify({
        codigo: codigoGerado,
        nome: novoNome.trim(),
        categoria: novaCat,
        valorSugerido: Number(novoValor) || 0,
        tempoEstimadoMinutos: Number(novoTempo) || 30,
        descricaoPadrao: novaDesc.trim() || undefined,
      }),
    });

    if (res.sucesso && res.dados) {
      const atualizados = [res.dados, ...servicos.filter((s) => s.id !== res.dados!.id)];
      setServicos(atualizados);
      salvarCatalogoServicos(atualizados);
      setFeedback(`Serviço "${res.dados.nome}" cadastrado com sucesso!`);
    }

    setNovoNome('');
    setNovaDesc('');
    setCriandoNovo(false);
  };

  const handleExcluir = async (id: string) => {
    if (!window.confirm('Remover este serviço do catálogo da oficina?')) return;
    const atualizados = servicos.filter((s) => s.id !== id);
    setServicos(atualizados);
    salvarCatalogoServicos(atualizados);
    await apiRequest(`/os/catalogo-servicos/${id}`, { method: 'DELETE' }).catch(() => {});
  };

  const servicosFiltrados = servicos.filter((s) => {
    const matchCat = filtroCat === 'TODAS' || s.categoria === filtroCat;
    const termo = busca.trim().toLowerCase();
    const matchBusca =
      !termo ||
      s.nome.toLowerCase().includes(termo) ||
      s.codigo.toLowerCase().includes(termo) ||
      (s.descricaoPadrao || '').toLowerCase().includes(termo);
    return matchCat && matchBusca;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Cabeçalho */}
      <div
        className="glass-panel"
        style={{
          padding: '20px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Wrench size={22} color="var(--primary)" /> Cadastro de Serviços da Oficina
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Tabela padronizada de serviços automotivos, solda, ferramentas e bancada para lançar em 1 clique nos atendimentos e OS.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCriandoNovo(!criandoNovo)}
          className="btn btn-primary"
        >
          <Plus size={16} /> {criandoNovo ? 'Fechar Formulário' : '+ Cadastrar Novo Serviço'}
        </button>
      </div>

      {feedback && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(16, 185, 129, 0.14)',
            border: '1px solid #10b981',
            color: '#10b981',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.86rem',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CheckCircle2 size={16} /> {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Formulário de Novo Serviço */}
      {criandoNovo && (
        <form
          onSubmit={handleCriarServico}
          className="glass-panel"
          style={{
            padding: '22px',
            border: '1.5px solid var(--primary)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--primary)' }}>
            + Novo Serviço Padronizado
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <div>
              <label className="input-label">Nome do Serviço *</label>
              <input
                type="text"
                required
                value={novoNome}
                onChange={(e) => setNovoNome(e.target.value)}
                placeholder="Ex: Solda em Rastelo / Foice / Troca de Óleo"
                className="input-field"
              />
            </div>

            <div>
              <label className="input-label">Categoria</label>
              <select
                value={novaCat}
                onChange={(e) => setNovaCat(e.target.value as any)}
                className="input-field"
              >
                <option value="SOLDA_SERRALHERIA">🔥 Solda & Serralheria</option>
                <option value="FERRAMENTAS_BANCADA">🛠️ Ferramentas & Bancada</option>
                <option value="MECANICA_GERAL">🚗 Mecânica Geral</option>
                <option value="FREIOS_SUSPENSAO">🛞 Freios & Suspensão</option>
                <option value="ELETRICA_DIAGNOSTICO">⚡ Elétrica & Diagnóstico</option>
                <option value="OUTROS">📋 Outros Serviços</option>
              </select>
            </div>

            <div>
              <label className="input-label">Valor Sugerido (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={novoValor}
                onChange={(e) => setNovoValor(Number(e.target.value))}
                className="input-field"
              />
            </div>

            <div>
              <label className="input-label">Tempo Estimado (minutos)</label>
              <input
                type="number"
                min="5"
                value={novoTempo}
                onChange={(e) => setNovoTempo(Number(e.target.value))}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="input-label">Descrição Técnica Padrão (Opcional)</label>
            <input
              type="text"
              value={novaDesc}
              onChange={(e) => setNovaDesc(e.target.value)}
              placeholder="Ex: Preparação, ponteamento, solda reforçada e acabamento com esmerilhadeira."
              className="input-field"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" onClick={() => setCriandoNovo(false)} className="btn btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              Salvar Serviço no Catálogo
            </button>
          </div>
        </form>
      )}

      {/* Filtros */}
      <div
        className="glass-panel"
        style={{
          padding: '14px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            placeholder="Buscar serviço por nome, código ou descrição (ex: Solda, Rastelo, Freio, Óleo)..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="input-field"
            style={{ paddingLeft: '36px' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { key: 'TODAS', label: 'Todos' },
            { key: 'SOLDA_SERRALHERIA', label: '🔥 Solda & Serralheria' },
            { key: 'FERRAMENTAS_BANCADA', label: '🛠️ Ferramentas & Bancada' },
            { key: 'MECANICA_GERAL', label: '🚗 Mecânica Geral' },
            { key: 'FREIOS_SUSPENSAO', label: '🛞 Freios & Suspensão' },
            { key: 'ELETRICA_DIAGNOSTICO', label: '⚡ Elétrica & Scanner' },
          ].map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setFiltroCat(cat.key)}
              className={`btn ${filtroCat === cat.key ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '6px 12px', fontSize: '0.78rem' }}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grade de Serviços */}
      {loading ? (
        <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
          Carregando catálogo de serviços...
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: '14px',
          }}
        >
          {servicosFiltrados.map((srv) => {
            const catMeta = CATEGORIAS_SERVICO_LABEL[srv.categoria] || CATEGORIAS_SERVICO_LABEL.OUTROS;
            return (
              <div
                key={srv.id}
                className="glass-panel"
                style={{
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span className={`badge ${catMeta.badge}`} style={{ fontSize: '0.7rem' }}>
                      {catMeta.label}
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontFamily: 'monospace' }}>
                      {srv.codigo}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.96rem', marginBottom: '4px' }}>{srv.nome}</div>
                  {srv.descricaoPadrao && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                      {srv.descricaoPadrao}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <strong style={{ fontSize: '1.05rem', color: 'var(--accent-green)' }}>
                      {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                        srv.valorSugerido
                      )}
                    </strong>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={12} /> {srv.tempoEstimadoMinutos} min
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleExcluir(srv.id)}
                    className="btn btn-secondary"
                    style={{ padding: '5px 8px', color: '#ef4444' }}
                    title="Remover serviço"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
