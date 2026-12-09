import React, { useState } from 'react';
import {
  Wrench,
  AlertCircle,
  ArrowRight,
  Image as ImageIcon,
  Upload,
  Eye,
  EyeOff,
  Building2,
  ArrowLeft,
} from 'lucide-react';
import { apiRequest, clearStoredToken, setStoredToken } from '../api';
import { ThemeSelector } from './ThemeSelector';

interface EmpresaDisponivel {
  empresaId: string;
  razaoSocial: string;
  nomeFantasia?: string | null;
  unidadeId: string;
  nomeUnidade: string;
  perfis: string[];
}

interface LoginModalProps {
  onLoginSuccess: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ onLoginSuccess }) => {
  const [modo, setModo] = useState<'LOGIN' | 'CADASTRO'>('LOGIN');

  // Login State (campos limpos — sem credenciais pré-preenchidas)
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);

  // Seleção pós-login (exibida SOMENTE se o e-mail tiver vínculo com mais de 1 oficina)
  const [empresasPendentes, setEmpresasPendentes] = useState<EmpresaDisponivel[]>([]);
  const [usuarioAutenticadoNome, setUsuarioAutenticadoNome] = useState('');
  const [selecionandoOficinaId, setSelecionandoOficinaId] = useState<string | null>(null);
  
  // Cadastro State
  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [telefone, setTelefone] = useState('');
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('SP');
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [nomeAdmin, setNomeAdmin] = useState('');
  const [emailAdmin, setEmailAdmin] = useState('');
  const [senhaAdmin, setSenhaAdmin] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setLogoUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const selecionarOficina = async (emp: EmpresaDisponivel) => {
    setSelecionandoOficinaId(emp.empresaId);
    setErrorMsg('');

    const res = await apiRequest('/auth/select-tenant', {
      method: 'POST',
      body: JSON.stringify({
        empresaId: emp.empresaId,
        unidadeId: emp.unidadeId,
      }),
    });

    setSelecionandoOficinaId(null);
    if (res.sucesso && res.dados?.token) {
      setStoredToken(res.dados.token);
      onLoginSuccess();
    } else {
      setErrorMsg(res.mensagem || 'Não foi possível acessar a oficina selecionada.');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), senha }),
    });

    setLoading(false);
    if (!res.sucesso || !res.dados?.token) {
      setErrorMsg(res.mensagem || 'E-mail ou senha inválidos.');
      return;
    }

    const empresas: EmpresaDisponivel[] = Array.isArray(res.dados.empresasDisponiveis)
      ? res.dados.empresasDisponiveis
      : [];

    // 1 oficina vinculada (fluxo padrão 99% dos casos): entra automaticamente
    if (res.dados.empresaAtivaId) {
      setStoredToken(res.dados.token);
      onLoginSuccess();
      return;
    }

    if (empresas.length === 1) {
      setStoredToken(res.dados.token);
      await selecionarOficina(empresas[0]);
      return;
    }

    // Múltiplas oficinas vinculadas ao mesmo e-mail: seleção segura pós-autenticação
    if (empresas.length > 1) {
      setStoredToken(res.dados.token);
      setUsuarioAutenticadoNome(res.dados.usuario?.nome || email.trim());
      setEmpresasPendentes(empresas);
      return;
    }

    setErrorMsg('Este usuário não possui nenhuma oficina ativa vinculada. Contate o administrador.');
  };

  const handleCadastro = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    const res = await apiRequest('/auth/register-company', {
      method: 'POST',
      body: JSON.stringify({
        razaoSocial,
        nomeFantasia,
        cnpj,
        telefone,
        cidade,
        uf,
        logoUrl: logoUrl || null,
        nomeUnidade: 'Matriz',
        nomeAdmin,
        emailAdmin,
        senhaAdmin,
      }),
    });

    setLoading(false);
    if (res.sucesso && res.dados?.token) {
      setStoredToken(res.dados.token);
      onLoginSuccess();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao cadastrar oficina');
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      position: 'relative',
    }}>
      {/* Seletor de Temas no canto superior direito da tela de Login */}
      <div style={{ position: 'fixed', top: '20px', right: '24px', zIndex: 100 }}>
        <ThemeSelector />
      </div>

      <div className="glass-panel" style={{ width: '100%', maxWidth: '460px', padding: '36px', background: 'var(--bg-surface)' }}>
        {/* Brand Header */}
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div style={{
            width: '54px',
            height: '54px',
            borderRadius: '16px',
            background: 'linear-gradient(135deg, var(--primary), #2563eb)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 25px var(--primary-glow)',
            marginBottom: '14px',
          }}>
            <Wrench size={28} color="#ffffff" />
          </div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.03em' }}>
            VORTEX <span style={{ color: 'var(--primary)' }}>AUTO</span>
          </h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Plataforma SaaS para Gestão de Oficinas Mecânicas
          </p>
        </div>

        {/* Tabs (ocultas durante a seleção pós-login de oficina) */}
        {empresasPendentes.length === 0 && (
          <div style={{
            display: 'flex',
            background: 'var(--bg-subtle)',
            padding: '4px',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '24px',
            border: '1px solid var(--border-subtle)',
          }}>
            <button
              type="button"
              onClick={() => { setModo('LOGIN'); setErrorMsg(''); }}
              style={{
                flex: 1,
                padding: '8px',
                border: 'none',
                borderRadius: '6px',
                background: modo === 'LOGIN' ? 'var(--primary-glow)' : 'transparent',
                color: modo === 'LOGIN' ? 'var(--primary)' : 'var(--text-muted)',
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: '0.86rem',
                transition: 'all 0.2s',
              }}
            >
              Acessar Oficina
            </button>
            <button
              type="button"
              onClick={() => { setModo('CADASTRO'); setErrorMsg(''); }}
              style={{
                flex: 1,
                padding: '8px',
                border: 'none',
                borderRadius: '6px',
                background: modo === 'CADASTRO' ? 'var(--primary-glow)' : 'transparent',
                color: modo === 'CADASTRO' ? 'var(--primary)' : 'var(--text-muted)',
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: '0.86rem',
                transition: 'all 0.2s',
              }}
            >
              Cadastrar Nova Oficina
            </button>
          </div>
        )}

        {errorMsg && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.15)',
            color: '#f87171',
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '18px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.84rem'
          }}>
            <AlertCircle size={16} /> {errorMsg}
          </div>
        )}

        {empresasPendentes.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ marginBottom: '4px' }}>
              <div style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Olá, {usuarioAutenticadoNome}
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                Seu login possui acesso a mais de uma oficina. Escolha qual deseja abrir:
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
              {empresasPendentes.map((emp) => {
                const carregandoEste = selecionandoOficinaId === emp.empresaId;
                return (
                  <button
                    key={`${emp.empresaId}-${emp.unidadeId}`}
                    type="button"
                    disabled={Boolean(selecionandoOficinaId)}
                    onClick={() => selecionarOficina(emp)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                      cursor: selecionandoOficinaId ? 'wait' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      color: 'var(--text-main)',
                      transition: 'border-color 0.15s',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '9px',
                          background: 'var(--primary-glow)',
                          color: 'var(--primary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Building2 size={18} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {emp.nomeFantasia || emp.razaoSocial}
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                          Unidade: {emp.nomeUnidade}
                        </div>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--primary)', flexShrink: 0 }}>
                      {carregandoEste ? 'Abrindo...' : <ArrowRight size={16} />}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                clearStoredToken();
                setEmpresasPendentes([]);
                setSenha('');
                setErrorMsg('');
              }}
              className="btn btn-secondary"
              style={{ width: '100%', padding: '9px', marginTop: '4px', fontSize: '0.82rem' }}
            >
              <ArrowLeft size={14} /> Usar outra conta
            </button>
          </div>
        ) : modo === 'LOGIN' ? (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label className="input-label">E-mail de Acesso</label>
              <input
                type="email"
                required
                autoFocus
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="seu.email@oficina.com.br"
              />
            </div>

            <div>
              <label className="input-label">Senha</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={mostrarSenha ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="input-field"
                  placeholder="Digite sua senha"
                  style={{ paddingRight: '42px' }}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setMostrarSenha((v) => !v)}
                  title={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: '4px',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  {mostrarSenha ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary"
              style={{ width: '100%', padding: '12px', marginTop: '6px' }}
            >
              {loading ? 'Autenticando...' : 'Entrar no Sistema'} <ArrowRight size={16} />
            </button>
          </form>
        ) : (
          <form onSubmit={handleCadastro} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label className="input-label">Razão Social da Oficina</label>
              <input
                type="text"
                required
                value={razaoSocial}
                onChange={(e) => setRazaoSocial(e.target.value)}
                placeholder="Ex: Auto Mecânica Premium Ltda"
                className="input-field"
              />
            </div>

            <div>
              <label className="input-label">Nome Fantasia (Opcional)</label>
              <input
                type="text"
                value={nomeFantasia}
                onChange={(e) => setNomeFantasia(e.target.value)}
                placeholder="Ex: Oficina Premium"
                className="input-field"
              />
            </div>

            {/* Campo de Upload da Logo / Foto da Oficina */}
            <div>
              <label className="input-label">Logo ou Foto da Oficina (Opcional)</label>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-subtle)',
                  border: '1px dashed var(--border-subtle)',
                }}
              >
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Logo da Oficina"
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '10px',
                      objectFit: 'cover',
                      border: '1px solid var(--primary)',
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '10px',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--text-muted)',
                      flexShrink: 0,
                    }}
                  >
                    <ImageIcon size={20} />
                  </div>
                )}

                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <label
                      className="btn btn-secondary"
                      style={{ padding: '5px 10px', fontSize: '0.76rem', cursor: 'pointer' }}
                    >
                      <Upload size={13} /> Selecionar Imagem
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadLogo}
                        style={{ display: 'none' }}
                      />
                    </label>
                    {logoUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoUrl('')}
                        className="btn btn-secondary"
                        style={{ padding: '5px 8px', fontSize: '0.72rem', color: '#ef4444' }}
                      >
                        Remover
                      </button>
                    )}
                  </div>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
                    PNG, JPG ou WEBP — Exibida no cabeçalho e nas Ordens de Serviço da oficina.
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label className="input-label">CNPJ</label>
                <input
                  type="text"
                  required
                  value={cnpj}
                  onChange={(e) => setCnpj(e.target.value)}
                  placeholder="00.000.000/0001-00"
                  className="input-field"
                />
              </div>
              <div>
                <label className="input-label">Telefone / WhatsApp</label>
                <input
                  type="text"
                  required
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="input-field"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
              <div>
                <label className="input-label">Cidade</label>
                <input
                  type="text"
                  required
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value)}
                  placeholder="São Paulo"
                  className="input-field"
                />
              </div>
              <div>
                <label className="input-label">UF</label>
                <input
                  type="text"
                  required
                  maxLength={2}
                  value={uf}
                  onChange={(e) => setUf(e.target.value.toUpperCase())}
                  placeholder="SP"
                  className="input-field"
                />
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '10px', marginTop: '6px' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--primary)' }}>
                Dados do Administrador Principal
              </span>
            </div>

            <div>
              <label className="input-label">Nome do Administrador</label>
              <input
                type="text"
                required
                value={nomeAdmin}
                onChange={(e) => setNomeAdmin(e.target.value)}
                placeholder="Carlos Alberto"
                className="input-field"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label className="input-label">E-mail</label>
                <input
                  type="email"
                  required
                  value={emailAdmin}
                  onChange={(e) => setEmailAdmin(e.target.value)}
                  placeholder="carlos@oficina.com"
                  className="input-field"
                />
              </div>
              <div>
                <label className="input-label">Senha</label>
                <input
                  type="password"
                  required
                  value={senhaAdmin}
                  onChange={(e) => setSenhaAdmin(e.target.value)}
                  placeholder="••••••••"
                  className="input-field"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary"
              style={{ width: '100%', padding: '12px', marginTop: '10px' }}
            >
              {loading ? 'Criando Oficina...' : 'Concluir Cadastro'} <ArrowRight size={16} />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
