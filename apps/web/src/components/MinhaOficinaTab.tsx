import React, { useState, useEffect } from 'react';
import {
  Building2,
  Users,
  UserPlus,
  Check,
  AlertCircle,
  Upload,
  Image as ImageIcon,
  ShieldCheck,
  Edit3,
  Power,
  X,
  Save,
} from 'lucide-react';
import { Colaborador, UserTenantContext } from '../types';
import { apiRequest } from '../api';
import { useDemoPlan } from '../context/DemoPlanContext';

interface MinhaOficinaTabProps {
  context: UserTenantContext;
  onEmpresaAtualizada: () => void;
}

interface PerfilDesc {
  codigo: string;
  nome: string;
  atividades: string;
  cor: string;
}

const PERFIS_ATIVIDADES: PerfilDesc[] = [
  {
    codigo: 'ADMIN_GERAL',
    nome: 'Administrador da Oficina',
    atividades: 'Acesso total: dados da oficina, usuários, cadastros, OS, financeiro, descontos e entrega.',
    cor: '#8b5cf6',
  },
  {
    codigo: 'GESTOR',
    nome: 'Gestor / Gerente',
    atividades: 'Gerencia toda a operação, autoriza entrega com débito, aplica descontos e gerencia equipe.',
    cor: '#0ea5e9',
  },
  {
    codigo: 'RECEPCAO',
    nome: 'Atendente / Recepção',
    atividades: 'Cadastra clientes/veículos, abre atendimentos com fotos, monta/apresenta orçamentos e entrega veículos.',
    cor: '#10b981',
  },
  {
    codigo: 'TECNICO',
    nome: 'Mecânico / Soldador / Técnico',
    atividades: 'Registra diagnósticos técnicos, executa atividades nas OS, anexa fotos do serviço e aponta peças.',
    cor: '#f59e0b',
  },
  {
    codigo: 'INSPETOR',
    nome: 'Inspetor de Qualidade',
    atividades: 'Realiza check-out técnico, valida reparos concluídos, aprova/reprova inspeções e libera entrega.',
    cor: '#ec4899',
  },
  {
    codigo: 'FINANCEIRO',
    nome: 'Financeiro / Caixa',
    atividades: 'Gera cobranças, simula taxas de maquininha/PIX, registra recebimentos, estornos e consulta relatórios.',
    cor: '#14b8a6',
  },
];

export const MinhaOficinaTab: React.FC<MinhaOficinaTabProps> = ({
  context,
  onEmpresaAtualizada,
}) => {
  const { infoPlano } = useDemoPlan();
  const [subAba, setSubAba] = useState<'DADOS' | 'EQUIPE'>('EQUIPE');

  // Dados da Empresa
  const [razaoSocial, setRazaoSocial] = useState(context.razaoSocialEmpresa);
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [inscricaoEstadual, setInscricaoEstadual] = useState('');
  const [telefone, setTelefone] = useState('');
  const [emailEmpresa, setEmailEmpresa] = useState('');
  const [enderecoEmpresa, setEnderecoEmpresa] = useState('');
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('SP');
  const [logoUrl, setLogoUrl] = useState<string>(context.logoUrl || '');
  // Integração WhatsApp (Evolution API)
  const [evolutionApiUrl, setEvolutionApiUrl] = useState('');
  const [evolutionInstance, setEvolutionInstance] = useState('');
  const [evolutionApiKey, setEvolutionApiKey] = useState('');
  const [testandoEvolution, setTestandoEvolution] = useState(false);
  const [salvandoEmpresa, setSalvandoEmpresa] = useState(false);

  // Colaboradores
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [loadingColab, setLoadingColab] = useState(true);
  const [feedback, setFeedback] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);

  // Modal Criar / Editar Colaborador
  const [modalUsuario, setModalUsuario] = useState(false);
  const [editandoVinculoId, setEditandoVinculoId] = useState<string | null>(null);
  const [uNome, setUNome] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uSenha, setUSenha] = useState('');
  const [uAlcada, setUAlcada] = useState<number>(10);
  const [uComissao, setUComissao] = useState<number>(0);
  const [uAtivo, setUAtivo] = useState(true);
  const [uPerfis, setUPerfis] = useState<string[]>(['TECNICO']);
  const [salvandoUsuario, setSalvandoUsuario] = useState(false);

  const podeEditarEmpresa =
    context.superAdmin ||
    context.perfis.includes('ADMIN_GERAL') ||
    context.perfis.includes('GESTOR') ||
    context.permissoes.includes('EMPRESA_GERENCIAR');

  const podeGerenciarUsuarios =
    context.superAdmin ||
    context.perfis.includes('ADMIN_GERAL') ||
    context.perfis.includes('GESTOR') ||
    context.permissoes.includes('USUARIO_GERENCIAR');

  const carregarDados = async () => {
    setLoadingColab(true);
    const [resEmp, resColab] = await Promise.all([
      apiRequest<any>('/admin/empresa'),
      podeGerenciarUsuarios ? apiRequest<Colaborador[]>('/admin/usuarios') : Promise.resolve({ sucesso: false, dados: [] }),
    ]);

    if (resEmp.sucesso && resEmp.dados) {
      setRazaoSocial(resEmp.dados.razaoSocial || '');
      setNomeFantasia(resEmp.dados.nomeFantasia || '');
      setCnpj(resEmp.dados.cnpj || '');
      setInscricaoEstadual(resEmp.dados.inscricaoEstadual || '');
      setTelefone(resEmp.dados.telefone || '');
      setEmailEmpresa(resEmp.dados.email || '');
      setEnderecoEmpresa(resEmp.dados.endereco || '');
      setCidade(resEmp.dados.cidade || '');
      setUf(resEmp.dados.uf || 'SP');
      setLogoUrl(resEmp.dados.logoUrl || '');
      setEvolutionApiUrl(resEmp.dados.evolutionApiUrl || '');
      setEvolutionInstance(resEmp.dados.evolutionInstance || '');
      setEvolutionApiKey(resEmp.dados.evolutionApiKey || '');
    }

    if (resColab.sucesso && Array.isArray(resColab.dados)) {
      setColaboradores(resColab.dados);
    }
    setLoadingColab(false);
  };

  useEffect(() => {
    carregarDados();
  }, [context.empresaId]);

  const handleUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setLogoUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSalvarEmpresa = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoEmpresa(true);
    setFeedback(null);

    const res = await apiRequest('/admin/empresa', {
      method: 'PUT',
      body: JSON.stringify({
        razaoSocial,
        nomeFantasia,
        inscricaoEstadual,
        telefone,
        email: emailEmpresa,
        endereco: enderecoEmpresa,
        cidade,
        uf,
        logoUrl: logoUrl || null,
        evolutionApiUrl,
        evolutionInstance,
        evolutionApiKey,
      }),
    });

    setSalvandoEmpresa(false);
    if (res.sucesso) {
      setFeedback({ tipo: 'sucesso', texto: 'Dados, logotipo e configurações de WhatsApp atualizados com sucesso!' });
      onEmpresaAtualizada();
    } else {
      setFeedback({ tipo: 'erro', texto: res.mensagem || 'Não foi possível salvar os dados da oficina.' });
    }
  };

  const handleTestarEvolution = async () => {
    setTestandoEvolution(true);
    setFeedback(null);
    const res = await apiRequest('/admin/empresa/evolution/testar');
    setTestandoEvolution(false);
    setFeedback({
      tipo: res.sucesso ? 'sucesso' : 'erro',
      texto: res.mensagem || (res.sucesso ? 'Evolution API conectada!' : 'Erro ao conectar na Evolution API.'),
    });
  };

  const abrirModalNovoColaborador = () => {
    setEditandoVinculoId(null);
    setUNome('');
    setUEmail('');
    setUSenha('oficina123');
    setUAlcada(10);
    setUComissao(0);
    setUAtivo(true);
    setUPerfis(['TECNICO']);
    setFeedback(null);
    setModalUsuario(true);
  };

  const abrirModalEditarColaborador = (c: Colaborador) => {
    setEditandoVinculoId(c.vinculoId);
    setUNome(c.nome);
    setUEmail(c.email);
    setUSenha('');
    setUAlcada(c.alcadaDesconto || 0);
    setUComissao(c.percentualComissao || 0);
    setUAtivo(c.ativo);
    setUPerfis(c.perfis.length > 0 ? c.perfis.map((p) => p.codigo) : ['TECNICO']);
    setFeedback(null);
    setModalUsuario(true);
  };

  const togglePerfil = (codigo: string) => {
    if (uPerfis.includes(codigo)) {
      if (uPerfis.length > 1) {
        setUPerfis(uPerfis.filter((p) => p !== codigo));
      }
    } else {
      setUPerfis([...uPerfis, codigo]);
    }
  };

  const handleSalvarColaborador = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoUsuario(true);
    setFeedback(null);

    const res = editandoVinculoId
      ? await apiRequest(`/admin/usuarios/${editandoVinculoId}`, {
          method: 'PUT',
          body: JSON.stringify({
            nome: uNome,
            ativo: uAtivo,
            alcadaDesconto: Number(uAlcada) || 0,
            percentualComissao: Number(uComissao) || 0,
            perfis: uPerfis,
            novaSenha: uSenha.trim().length >= 6 ? uSenha.trim() : undefined,
          }),
        })
      : await apiRequest('/admin/usuarios', {
          method: 'POST',
          body: JSON.stringify({
            nome: uNome,
            email: uEmail,
            senha: uSenha,
            alcadaDesconto: Number(uAlcada) || 0,
            percentualComissao: Number(uComissao) || 0,
            perfis: uPerfis,
          }),
        });

    setSalvandoUsuario(false);
    if (res.sucesso) {
      setModalUsuario(false);
      setFeedback({
        tipo: 'sucesso',
        texto: editandoVinculoId
          ? 'Permissões e dados do usuário atualizados com sucesso!'
          : 'Novo usuário da oficina cadastrado com sucesso!',
      });
      carregarDados();
    } else {
      setFeedback({ tipo: 'erro', texto: res.mensagem || 'Erro ao salvar usuário.' });
    }
  };

  const handleAlternarStatusUsuario = async (c: Colaborador) => {
    const res = await apiRequest(`/admin/usuarios/${c.vinculoId}`, {
      method: 'PUT',
      body: JSON.stringify({ ativo: !c.ativo }),
    });
    if (res.sucesso) {
      setFeedback({
        tipo: 'sucesso',
        texto: `Acesso de ${c.nome} ${!c.ativo ? 'reativado' : 'desativado'} com sucesso.`,
      });
      carregarDados();
    } else {
      setFeedback({ tipo: 'erro', texto: res.mensagem || 'Erro ao alterar status do usuário.' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header da Página */}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '12px',
              background: 'rgba(139, 92, 246, 0.15)',
              color: 'var(--accent-purple)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Building2 size={24} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>Minha Oficina & Equipe</h2>
              <span className={`badge ${infoPlano.badgeCor}`}>{infoPlano.nome}</span>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Gerencie os dados cadastrais, o logotipo e os usuários da oficina com suas atividades e permissões.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setSubAba('EQUIPE')}
            className={`btn ${subAba === 'EQUIPE' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Users size={16} /> Usuários & Permissões ({colaboradores.length})
          </button>
          <button
            type="button"
            onClick={() => setSubAba('DADOS')}
            className={`btn ${subAba === 'DADOS' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Building2 size={16} /> Dados & Logo da Oficina
          </button>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-sm)',
            background: feedback.tipo === 'sucesso' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
            border: `1px solid ${feedback.tipo === 'sucesso' ? '#10b981' : '#ef4444'}`,
            color: feedback.tipo === 'sucesso' ? '#10b981' : '#ef4444',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.86rem',
            fontWeight: 500,
          }}
        >
          <span>{feedback.texto}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* SUB-ABA 1: USUÁRIOS E PERMISSÕES DA OFICINA */}
      {subAba === 'EQUIPE' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="glass-panel" style={{ padding: '22px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '18px',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800 }}>Usuários Cadastrados na Oficina</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Defina quem pode acessar o sistema, qual a função de cada colaborador e qual a alçada de desconto.
                </p>
              </div>

              {podeGerenciarUsuarios && (
                <button type="button" onClick={abrirModalNovoColaborador} className="btn btn-primary">
                  <UserPlus size={16} /> + Cadastrar Novo Usuário
                </button>
              )}
            </div>

            {!podeGerenciarUsuarios ? (
              <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                <AlertCircle size={28} color="var(--accent-amber)" style={{ marginBottom: '8px' }} />
                <div>Seu perfil atual não possui permissão para gerenciar usuários. Solicite ao Administrador da Oficina.</div>
              </div>
            ) : loadingColab ? (
              <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)' }}>
                Carregando equipe da oficina...
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }}>
                      <th style={{ padding: '12px 14px' }}>Usuário</th>
                      <th style={{ padding: '12px 14px' }}>E-mail de Acesso</th>
                      <th style={{ padding: '12px 14px' }}>Perfis & Atividades</th>
                      <th style={{ padding: '12px 14px' }}>Alçada Desconto</th>
                      <th style={{ padding: '12px 14px' }}>Comissão OS</th>
                      <th style={{ padding: '12px 14px' }}>Status</th>
                      <th style={{ padding: '12px 14px', textAlign: 'right' }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {colaboradores.map((colab) => (
                      <tr key={colab.vinculoId} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '14px', fontWeight: 700 }}>{colab.nome}</td>
                        <td style={{ padding: '14px', color: 'var(--text-muted)' }}>{colab.email}</td>
                        <td style={{ padding: '14px' }}>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {colab.perfis.map((p) => (
                              <span key={p.codigo} className="badge badge-purple" style={{ fontSize: '0.72rem' }}>
                                {p.nome}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td style={{ padding: '14px', fontWeight: 600, color: 'var(--accent-amber)' }}>
                          {colab.alcadaDesconto > 0 ? `Até ${colab.alcadaDesconto}%` : 'Sem alçada'}
                        </td>
                        <td style={{ padding: '14px', fontWeight: 700, color: (colab.percentualComissao || 0) > 0 ? '#10b981' : 'var(--text-muted)' }}>
                          {(colab.percentualComissao || 0) > 0 ? `${colab.percentualComissao}%` : '—'}
                        </td>
                        <td style={{ padding: '14px' }}>
                          <span className={`badge ${colab.ativo ? 'badge-green' : 'badge-red'}`}>
                            {colab.ativo ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                        <td style={{ padding: '14px', textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button
                              type="button"
                              onClick={() => abrirModalEditarColaborador(colab)}
                              className="btn btn-secondary"
                              style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                              title="Editar perfis, senha e permissões"
                            >
                              <Edit3 size={13} /> Permissões
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAlternarStatusUsuario(colab)}
                              className="btn btn-secondary"
                              style={{ padding: '5px 8px', fontSize: '0.74rem' }}
                              title={colab.ativo ? 'Desativar usuário' : 'Reativar usuário'}
                            >
                              <Power size={13} color={colab.ativo ? '#ef4444' : '#10b981'} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Guia Visual dos Perfis e Atividades Permitidas */}
          <div className="glass-panel" style={{ padding: '20px 22px' }}>
            <h4 style={{ fontSize: '0.96rem', fontWeight: 800, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={18} color="var(--primary)" /> Matriz de Atividades & Permissões por Perfil
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
              {PERFIS_ATIVIDADES.map((p) => (
                <div
                  key={p.codigo}
                  style={{
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    borderLeft: `4px solid ${p.cor}`,
                    borderRadius: 'var(--radius-sm)',
                    padding: '12px 14px',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.86rem', color: p.cor }}>{p.nome}</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px', lineHeight: 1.4 }}>
                    {p.atividades}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-ABA 2: DADOS DA OFICINA & LOGOTIPO */}
      {subAba === 'DADOS' && (
        <div className="glass-panel" style={{ padding: '24px', maxWidth: '780px' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '4px' }}>
            Dados Cadastrais & Identidade Visual da Oficina
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '18px' }}>
            Essas informações e o logotipo aparecem no topo do sistema e nas Ordens de Serviço impressas para os seus clientes.
          </p>

          <form onSubmit={handleSalvarEmpresa} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Upload de Logo */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
                border: '1px dashed var(--border-subtle)',
              }}
            >
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="Logo"
                  style={{
                    width: '68px',
                    height: '68px',
                    borderRadius: '12px',
                    objectFit: 'cover',
                    border: '2px solid var(--primary)',
                  }}
                />
              ) : (
                <div
                  style={{
                    width: '68px',
                    height: '68px',
                    borderRadius: '12px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--text-muted)',
                  }}
                >
                  <ImageIcon size={28} />
                </div>
              )}

              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: '6px' }}>
                  Logotipo da Oficina
                </div>
                {podeEditarEmpresa && (
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <label className="btn btn-secondary" style={{ fontSize: '0.78rem', padding: '6px 12px', cursor: 'pointer' }}>
                      <Upload size={14} /> {logoUrl ? 'Trocar Logo' : 'Enviar Logo'}
                      <input type="file" accept="image/*" onChange={handleUploadLogo} style={{ display: 'none' }} />
                    </label>
                    {logoUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoUrl('')}
                        className="btn btn-secondary"
                        style={{ fontSize: '0.74rem', padding: '6px 10px', color: '#ef4444' }}
                      >
                        Remover
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label className="input-label">Razão Social</label>
                <input
                  type="text"
                  required
                  disabled={!podeEditarEmpresa}
                  value={razaoSocial}
                  onChange={(e) => setRazaoSocial(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="input-label">Nome Fantasia</label>
                <input
                  type="text"
                  disabled={!podeEditarEmpresa}
                  value={nomeFantasia}
                  onChange={(e) => setNomeFantasia(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label className="input-label">CNPJ (Identificador Fiscal)</label>
                <input type="text" disabled value={cnpj} className="input-field" style={{ opacity: 0.7 }} />
              </div>
              <div>
                <label className="input-label">Inscrição Estadual (Exibida no Orçamento PDF)</label>
                <input
                  type="text"
                  disabled={!podeEditarEmpresa}
                  value={inscricaoEstadual}
                  onChange={(e) => setInscricaoEstadual(e.target.value)}
                  placeholder="Ex: 123.456.789.012 ou ISENTO"
                  className="input-field"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label className="input-label">Telefone / WhatsApp da Oficina *</label>
                <input
                  type="text"
                  required
                  disabled={!podeEditarEmpresa}
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="input-label">E-mail de Contato (Exibido no Orçamento PDF)</label>
                <input
                  type="email"
                  disabled={!podeEditarEmpresa}
                  value={emailEmpresa}
                  onChange={(e) => setEmailEmpresa(e.target.value)}
                  placeholder="contato@suaoficina.com.br"
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="input-label">Endereço Completo (Rua, Número, Bairro, CEP)</label>
              <input
                type="text"
                disabled={!podeEditarEmpresa}
                value={enderecoEmpresa}
                onChange={(e) => setEnderecoEmpresa(e.target.value)}
                placeholder="Ex: Av. Brasil, 1250 - Centro - CEP 01000-000"
                className="input-field"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
              <div>
                <label className="input-label">Cidade</label>
                <input
                  type="text"
                  required
                  disabled={!podeEditarEmpresa}
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="input-label">UF</label>
                <input
                  type="text"
                  required
                  maxLength={2}
                  disabled={!podeEditarEmpresa}
                  value={uf}
                  onChange={(e) => setUf(e.target.value.toUpperCase())}
                  className="input-field"
                />
              </div>
            </div>

            {/* Integração WhatsApp via Evolution API */}
            <div
              style={{
                marginTop: '8px',
                padding: '16px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(16, 185, 129, 0.06)',
                border: '1px solid rgba(16, 185, 129, 0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#10b981' }}>
                    📲 Integração WhatsApp — Evolution API (Opcional)
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Quando configurada, o botão "Enviar no WhatsApp" dispara o orçamento automaticamente pelo seu número sem precisar abrir o WhatsApp Web.
                  </div>
                </div>
                {podeEditarEmpresa && (
                  <button
                    type="button"
                    disabled={testandoEvolution}
                    onClick={handleTestarEvolution}
                    className="btn btn-secondary"
                    style={{ padding: '6px 12px', fontSize: '0.76rem', borderColor: '#10b981', color: '#10b981' }}
                  >
                    {testandoEvolution ? 'Testando...' : 'Testar Conexão Evolution'}
                  </button>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                <div>
                  <label className="input-label">URL do Servidor Evolution API</label>
                  <input
                    type="url"
                    disabled={!podeEditarEmpresa}
                    value={evolutionApiUrl}
                    onChange={(e) => setEvolutionApiUrl(e.target.value)}
                    placeholder="https://evolution.seudominio.com.br"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="input-label">Nome da Instância</label>
                  <input
                    type="text"
                    disabled={!podeEditarEmpresa}
                    value={evolutionInstance}
                    onChange={(e) => setEvolutionInstance(e.target.value)}
                    placeholder="Ex: oficina-principal"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="input-label">Global / Instance API Key</label>
                  <input
                    type="password"
                    disabled={!podeEditarEmpresa}
                    value={evolutionApiKey}
                    onChange={(e) => setEvolutionApiKey(e.target.value)}
                    placeholder="Sua apikey secreta"
                    className="input-field"
                  />
                </div>
              </div>
            </div>

            {podeEditarEmpresa && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button type="submit" disabled={salvandoEmpresa} className="btn btn-primary">
                  <Save size={16} /> {salvandoEmpresa ? 'Salvando...' : 'Salvar Dados da Oficina'}
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* Modal Criar / Editar Usuário e Permissões */}
      {modalUsuario && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1400,
            padding: '16px',
          }}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '540px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '26px',
              background: 'var(--bg-surface)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                {editandoVinculoId ? 'Editar Usuário & Permissões' : 'Cadastrar Novo Usuário da Oficina'}
              </h3>
              <button
                type="button"
                onClick={() => setModalUsuario(false)}
                className="btn btn-secondary"
                style={{ padding: '6px' }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSalvarColaborador} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label className="input-label">Nome Completo *</label>
                <input
                  type="text"
                  required
                  value={uNome}
                  onChange={(e) => setUNome(e.target.value)}
                  placeholder="Ex: Marcos Mecânico"
                  className="input-field"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="input-label">E-mail de Login *</label>
                  <input
                    type="email"
                    required
                    disabled={Boolean(editandoVinculoId)}
                    value={uEmail}
                    onChange={(e) => setUEmail(e.target.value)}
                    placeholder="marcos@oficina.com.br"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="input-label">
                    {editandoVinculoId ? 'Nova Senha (opcional)' : 'Senha Inicial *'}
                  </label>
                  <input
                    type="text"
                    required={!editandoVinculoId}
                    minLength={editandoVinculoId ? undefined : 6}
                    value={uSenha}
                    onChange={(e) => setUSenha(e.target.value)}
                    placeholder={editandoVinculoId ? 'Deixe vazio para manter' : 'Mínimo 6 caracteres'}
                    className="input-field"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="input-label">Alçada Máxima de Desconto (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={uAlcada}
                    onChange={(e) => setUAlcada(Number(e.target.value))}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="input-label">Comissão sobre Serviços (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={100}
                    value={uComissao}
                    onChange={(e) => setUComissao(Number(e.target.value))}
                    placeholder="Ex: 10"
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="input-label" style={{ marginBottom: '6px' }}>
                  Selecione os Perfis e Atividades Permitidas *
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {PERFIS_ATIVIDADES.map((p) => {
                    const selecionado = uPerfis.includes(p.codigo);
                    return (
                      <div
                        key={p.codigo}
                        onClick={() => togglePerfil(p.codigo)}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 'var(--radius-sm)',
                          border: `1.5px solid ${selecionado ? p.cor : 'var(--border-subtle)'}`,
                          background: selecionado ? 'var(--primary-glow)' : 'var(--bg-subtle)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: '10px',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{p.nome}</div>
                          <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                            {p.atividades}
                          </div>
                        </div>
                        {selecionado && <Check size={16} color={p.cor} style={{ flexShrink: 0, marginTop: '2px' }} />}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setModalUsuario(false)}
                  className="btn btn-secondary"
                >
                  Cancelar
                </button>
                <button type="submit" disabled={salvandoUsuario} className="btn btn-primary">
                  {salvandoUsuario ? 'Salvando...' : editandoVinculoId ? 'Salvar Alterações' : 'Cadastrar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
