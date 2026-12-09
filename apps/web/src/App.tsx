import React, { useEffect, useState } from 'react';
import {
  Users,
  ShieldAlert,
  Database,
  Building,
  CheckCircle2,
  Server,
  Layers,
  ClipboardList,
  Car,
  Wrench,
  Package,
  DollarSign,
  TrendingUp,
  ShoppingCart,
  Store,
  Crown,
  LayoutDashboard,
  BookOpen,
  Keyboard,
  X,
} from 'lucide-react';
import { Header } from './components/Header';
import { NovoAtendimentoModal } from './components/NovoAtendimentoModal';
import { DemoPlanBar } from './components/DemoPlanBar';
import { DashboardOficinaTab } from './components/DashboardOficinaTab';
import { MinhaOficinaTab } from './components/MinhaOficinaTab';
import { CatalogoServicosTab } from './components/CatalogoServicosTab';
import { JornadaVisualizer } from './components/JornadaVisualizer';
import { AuditoriaTab } from './components/AuditoriaTab';
import { AtendimentosTab } from './components/AtendimentosTab';
import { ClientesVeiculosTab } from './components/ClientesVeiculosTab';
import { OrdensServicoTab } from './components/OrdensServicoTab';
import { EstoqueTab } from './components/EstoqueTab';
import { ComprasMRPTab } from './components/ComprasMRPTab';
import { VendasBalcaoTab } from './components/VendasBalcaoTab';
import { FinanceiroTab } from './components/FinanceiroTab';
import { RelatoriosTab } from './components/RelatoriosTab';
import { SuperAdminOficinasTab } from './components/SuperAdminOficinasTab';
import { LoginModal } from './components/LoginModal';
import { apiRequest, clearStoredToken } from './api';
import { UserTenantContext, Colaborador, RegistroAuditoria } from './types';
import { DemoPlanProvider, useDemoPlan } from './context/DemoPlanContext';
import { ThemeProvider } from './context/ThemeContext';

type AbaSistema =
  | 'DASHBOARD'
  | 'ATENDIMENTOS'
  | 'ORDENS_SERVICO'
  | 'CATALOGO_SERVICOS'
  | 'CLIENTES_VEICULOS'
  | 'ESTOQUE'
  | 'COMPRAS_MRP'
  | 'VENDAS_BALCAO'
  | 'FINANCEIRO'
  | 'RELATORIOS'
  | 'MINHA_OFICINA'
  | 'JORNADA'
  | 'AUDITORIA'
  | 'SISTEMA'
  | 'SUPER_ADMIN_OFICINAS';

const AppContent: React.FC = () => {
  const [context, setContext] = useState<UserTenantContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [abaAtiva, setAbaAtiva] = useState<AbaSistema>('DASHBOARD');

  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [auditorias, setAuditorias] = useState<RegistroAuditoria[]>([]);
  const [modalAtalhos, setModalAtalhos] = useState(false);
  const [modalNovoAtendGlobal, setModalNovoAtendGlobal] = useState(false);
  const [refreshAtendKey, setRefreshAtendKey] = useState(0);

  const { planoAtivo, isAbaPermitida, infoPlano, sincronizarComSessao } = useDemoPlan();

  // Motor Global de Teclas de Atalho (F1..F10 + ESC)
  useEffect(() => {
    if (!context) return;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        setModalAtalhos((prev) => !prev);
      } else if (e.key === 'F2') {
        e.preventDefault();
        setModalNovoAtendGlobal(true);
      } else if (e.key === 'F6' && isAbaPermitida('CLIENTES_VEICULOS')) {
        e.preventDefault();
        setModalAtalhos(false);
        setAbaAtiva('CLIENTES_VEICULOS');
      } else if (e.key === 'F7') {
        e.preventDefault();
        setModalAtalhos(false);
        setAbaAtiva('CATALOGO_SERVICOS');
      } else if (e.key === 'F8' && isAbaPermitida('ESTOQUE')) {
        e.preventDefault();
        setModalAtalhos(false);
        setAbaAtiva('ESTOQUE');
      } else if (e.key === 'F9' && isAbaPermitida('FINANCEIRO')) {
        e.preventDefault();
        setModalAtalhos(false);
        setAbaAtiva('FINANCEIRO');
      } else if (e.key === 'Escape') {
        if (modalAtalhos) setModalAtalhos(false);
        else if (modalNovoAtendGlobal) setModalNovoAtendGlobal(false);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [context, planoAtivo, modalAtalhos, modalNovoAtendGlobal]);

  // Quando o plano mudar, se a aba ativa não for suportada no plano atual, volta para DASHBOARD
  useEffect(() => {
    if (!isAbaPermitida(abaAtiva)) {
      setAbaAtiva('DASHBOARD');
    }
  }, [planoAtivo]);

  const carregarSessao = async () => {
    setLoading(true);
    const res = await apiRequest<UserTenantContext>('/auth/me');
    if (res.sucesso && res.dados) {
      setContext(res.dados);
      sincronizarComSessao(res.dados.empresaId, res.dados.planoAssinatura);
      if (res.dados.superAdmin || res.dados.perfis.includes('ADMIN_GERAL')) {
        carregarDadosAdmin();
      }
    } else {
      setContext(null);
    }
    setLoading(false);
  };

  const carregarDadosAdmin = async () => {
    const [resColab, resAudit] = await Promise.all([
      apiRequest<Colaborador[]>('/admin/usuarios'),
      apiRequest<RegistroAuditoria[]>('/admin/auditorias'),
    ]);

    if (resColab.sucesso && resColab.dados) {
      setColaboradores(resColab.dados);
    }
    if (resAudit.sucesso && resAudit.dados) {
      setAuditorias(resAudit.dados);
    }
  };

  useEffect(() => {
    carregarSessao();
  }, []);

  const handleLogout = () => {
    clearStoredToken();
    setContext(null);
    setAbaAtiva('DASHBOARD');
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--primary)' }}>
            Vortex Auto
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '6px' }}>
            Carregando ambiente da oficina...
          </div>
        </div>
      </div>
    );
  }

  if (!context) {
    return (
      <LoginModal
        onLoginSuccess={() => {
          setAbaAtiva('DASHBOARD');
          carregarSessao();
        }}
      />
    );
  }

  const isSuperAdmin = Boolean(context.superAdmin);
  const podeGerenciarOficina = Boolean(
    isSuperAdmin ||
      context.perfis.includes('ADMIN_GERAL') ||
      context.perfis.includes('GESTOR') ||
      context.permissoes.includes('EMPRESA_GERENCIAR') ||
      context.permissoes.includes('USUARIO_GERENCIAR')
  );

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header
        context={context}
        onLogout={handleLogout}
        onIrInicio={() => setAbaAtiva('DASHBOARD')}
        onAbrirAtalhos={() => setModalAtalhos(true)}
        onAbrirGestaoOficinas={isSuperAdmin ? () => setAbaAtiva('SUPER_ADMIN_OFICINAS') : undefined}
        onAbrirMinhaOficina={podeGerenciarOficina ? () => setAbaAtiva('MINHA_OFICINA') : undefined}
        minhaOficinaAtiva={abaAtiva === 'MINHA_OFICINA'}
      />

      <main style={{ flex: 1, padding: '0 24px 32px 24px', maxWidth: '1440px', width: '100%', margin: '0 auto' }}>
        {/* Barra Comercial e KPIs Técnicos SaaS: Visíveis EXCLUSIVAMENTE para o SuperAdmin da Plataforma */}
        {isSuperAdmin && (
          <>
            <DemoPlanBar onAbrirGestaoOficinas={() => setAbaAtiva('SUPER_ADMIN_OFICINAS')} />

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '14px',
                marginBottom: '20px',
              }}
            >
              <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                {context.logoUrl ? (
                  <img
                    src={context.logoUrl}
                    alt={context.razaoSocialEmpresa}
                    style={{ width: '44px', height: '44px', borderRadius: '10px', objectFit: 'cover', border: '2px solid var(--primary)', flexShrink: 0 }}
                  />
                ) : (
                  <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: 'rgba(14, 165, 233, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
                    <Building size={22} />
                  </div>
                )}
                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Oficina Conectada (Tenant)</div>
                  <div style={{ fontSize: '1.02rem', fontWeight: 700 }}>{context.razaoSocialEmpresa}</div>
                  <span className={`badge ${infoPlano.badgeCor}`} style={{ marginTop: '4px', fontSize: '0.68rem' }}>
                    <CheckCircle2 size={11} /> {infoPlano.nome}
                  </span>
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#34d399', flexShrink: 0 }}>
                  <Users size={22} />
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Equipe da Oficina</div>
                  <div style={{ fontSize: '1.02rem', fontWeight: 700 }}>
                    {colaboradores.length} Colaborador{colaboradores.length !== 1 ? 'es' : ''}
                  </div>
                  <span className="badge badge-blue" style={{ marginTop: '4px', fontSize: '0.68rem' }}>RBAC Ativo</span>
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-amber)', flexShrink: 0 }}>
                  <ShieldAlert size={22} />
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Trilha de Auditoria</div>
                  <div style={{ fontSize: '1.02rem', fontWeight: 700 }}>{auditorias.length} Eventos</div>
                  <span className="badge badge-amber" style={{ marginTop: '4px', fontSize: '0.68rem' }}>Rastreabilidade 100%</span>
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: 'rgba(139, 92, 246, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-purple)', flexShrink: 0 }}>
                  <Database size={22} />
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Banco Multi-Tenant</div>
                  <div style={{ fontSize: '1.02rem', fontWeight: 700 }}>PostgreSQL 17</div>
                  <span className="badge badge-purple" style={{ marginTop: '4px', fontSize: '0.68rem' }}>Transacional ACID</span>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Navegação Principal Limpa e Enxuta */}
        <div
          style={{
            display: 'flex',
            gap: '6px',
            borderBottom: '1px solid var(--border-subtle)',
            paddingBottom: '10px',
            marginBottom: '16px',
            overflowX: 'auto',
          }}
        >
          <button
            onClick={() => setAbaAtiva('DASHBOARD')}
            className={`btn ${abaAtiva === 'DASHBOARD' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
          >
            <LayoutDashboard size={15} /> Início
          </button>

          {isAbaPermitida('ATENDIMENTOS') && (
            <button
              onClick={() => setAbaAtiva('ATENDIMENTOS')}
              className={`btn ${abaAtiva === 'ATENDIMENTOS' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
            >
              <ClipboardList size={15} /> Pátio (Kanban)
            </button>
          )}

          {isAbaPermitida('ORDENS_SERVICO') && (
            <button
              onClick={() => setAbaAtiva('ORDENS_SERVICO')}
              className={`btn ${abaAtiva === 'ORDENS_SERVICO' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
            >
              <Wrench size={15} /> Ordens de Serviço
            </button>
          )}

          {isAbaPermitida('FINANCEIRO') && (
            <button
              onClick={() => setAbaAtiva('FINANCEIRO')}
              className={`btn ${abaAtiva === 'FINANCEIRO' ? 'btn-primary' : 'btn-secondary'}`}
              title="Financeiro & Cobranças (Atalho: F9)"
              style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
            >
              <DollarSign size={15} /> Financeiro
            </button>
          )}

          <button
            onClick={() => setAbaAtiva('CATALOGO_SERVICOS')}
            className={`btn ${abaAtiva === 'CATALOGO_SERVICOS' ? 'btn-primary' : 'btn-secondary'}`}
            title="Catálogo de Serviços (Atalho: F7)"
            style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
          >
            <BookOpen size={15} /> Serviços
          </button>

          {isAbaPermitida('CLIENTES_VEICULOS') && (
            <button
              onClick={() => setAbaAtiva('CLIENTES_VEICULOS')}
              className={`btn ${abaAtiva === 'CLIENTES_VEICULOS' ? 'btn-primary' : 'btn-secondary'}`}
              title="Clientes & Veículos (Atalho: F6)"
              style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
            >
              <Car size={15} /> Clientes
            </button>
          )}

          {isAbaPermitida('ESTOQUE') && (
            <button
              onClick={() => setAbaAtiva('ESTOQUE')}
              className={`btn ${abaAtiva === 'ESTOQUE' ? 'btn-primary' : 'btn-secondary'}`}
              title={planoAtivo === 'BASICO' ? 'Cadastro de Peças (Atalho: F8)' : 'Estoque & Peças (Atalho: F8)'}
              style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
            >
              <Package size={15} /> {planoAtivo === 'BASICO' ? 'Peças' : 'Estoque'}
            </button>
          )}

          {isAbaPermitida('COMPRAS_MRP') && (
            <button
              onClick={() => setAbaAtiva('COMPRAS_MRP')}
              className={`btn ${abaAtiva === 'COMPRAS_MRP' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
            >
              <ShoppingCart size={15} /> Compras
            </button>
          )}

          {isAbaPermitida('VENDAS_BALCAO') && (
            <button
              onClick={() => setAbaAtiva('VENDAS_BALCAO')}
              className={`btn ${abaAtiva === 'VENDAS_BALCAO' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
            >
              <Store size={15} /> Balcão
            </button>
          )}

          {isAbaPermitida('RELATORIOS') && (
            <button
              onClick={() => setAbaAtiva('RELATORIOS')}
              className={`btn ${abaAtiva === 'RELATORIOS' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
            >
              <TrendingUp size={15} /> Relatórios
            </button>
          )}

          {/* Abas técnicas visíveis apenas para SuperAdmin */}
          {isSuperAdmin && isAbaPermitida('JORNADA') && (
            <button
              onClick={() => setAbaAtiva('JORNADA')}
              className={`btn ${abaAtiva === 'JORNADA' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
            >
              <Layers size={15} /> Jornada
            </button>
          )}

          {isSuperAdmin && isAbaPermitida('AUDITORIA') && (
            <button
              onClick={() => setAbaAtiva('AUDITORIA')}
              className={`btn ${abaAtiva === 'AUDITORIA' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
            >
              <ShieldAlert size={15} /> Auditoria
            </button>
          )}

          {isSuperAdmin && isAbaPermitida('SISTEMA') && (
            <button
              onClick={() => setAbaAtiva('SISTEMA')}
              className={`btn ${abaAtiva === 'SISTEMA' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '7px 13px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
            >
              <Server size={15} /> Arquitetura
            </button>
          )}

          {isSuperAdmin && (
            <button
              onClick={() => setAbaAtiva('SUPER_ADMIN_OFICINAS')}
              className={`btn ${abaAtiva === 'SUPER_ADMIN_OFICINAS' ? 'btn-primary' : 'btn-secondary'}`}
              style={{
                padding: '7px 13px',
                fontSize: '0.84rem',
                whiteSpace: 'nowrap',
                border:
                  abaAtiva === 'SUPER_ADMIN_OFICINAS'
                    ? '1px solid var(--accent-amber)'
                    : '1px solid rgba(245, 158, 11, 0.4)',
                color: abaAtiva === 'SUPER_ADMIN_OFICINAS' ? '#ffffff' : 'var(--accent-amber)',
              }}
            >
              <Crown size={15} /> Oficinas & Planos
            </button>
          )}
        </div>

        {/* Tab Content */}
        {abaAtiva === 'DASHBOARD' && (
          <DashboardOficinaTab
            context={context}
            podeGerenciarOficina={podeGerenciarOficina}
            onNavegarAba={(aba) => setAbaAtiva(aba)}
          />
        )}

        {abaAtiva === 'MINHA_OFICINA' && podeGerenciarOficina && (
          <MinhaOficinaTab
            context={context}
            onEmpresaAtualizada={() => {
              carregarSessao();
            }}
          />
        )}

        {abaAtiva === 'CATALOGO_SERVICOS' && <CatalogoServicosTab />}

        {abaAtiva === 'SUPER_ADMIN_OFICINAS' && isSuperAdmin && (
          <SuperAdminOficinasTab
            empresaAtivaId={context.empresaId}
            onTenantSwitched={() => {
              carregarSessao();
              setAbaAtiva('DASHBOARD');
            }}
          />
        )}

        {abaAtiva === 'ATENDIMENTOS' && (
          <AtendimentosTab key={refreshAtendKey} onIrParaClientes={() => setAbaAtiva('CLIENTES_VEICULOS')} />
        )}

        {abaAtiva === 'ORDENS_SERVICO' && <OrdensServicoTab />}

        {abaAtiva === 'ESTOQUE' && isAbaPermitida('ESTOQUE') && <EstoqueTab />}

        {abaAtiva === 'COMPRAS_MRP' && isAbaPermitida('COMPRAS_MRP') && <ComprasMRPTab />}

        {abaAtiva === 'VENDAS_BALCAO' && isAbaPermitida('VENDAS_BALCAO') && <VendasBalcaoTab />}

        {abaAtiva === 'FINANCEIRO' && <FinanceiroTab />}

        {abaAtiva === 'RELATORIOS' && isAbaPermitida('RELATORIOS') && <RelatoriosTab />}

        {abaAtiva === 'CLIENTES_VEICULOS' && isAbaPermitida('CLIENTES_VEICULOS') && <ClientesVeiculosTab />}

        {abaAtiva === 'JORNADA' && isSuperAdmin && <JornadaVisualizer />}

        {abaAtiva === 'AUDITORIA' && isSuperAdmin && (
          <AuditoriaTab auditorias={auditorias} onRefresh={carregarDadosAdmin} />
        )}

        {abaAtiva === 'SISTEMA' && isSuperAdmin && (
          <div className="glass-panel" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '8px' }}>
              Fundação Técnica e Módulos Operacionais
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
              Parâmetros e diretrizes ativas no backend e banco de dados do Vortex Auto.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
              <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '16px' }}>
                <div style={{ fontWeight: 600, color: 'var(--primary)', marginBottom: '8px' }}>Isolamento Multi-Tenant</div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  Validação estrita de token JWT, injeção obrigatória de <code>empresa_id</code> em todas as queries e RBAC completo.
                </p>
              </div>
              <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '16px' }}>
                <div style={{ fontWeight: 600, color: 'var(--primary)', marginBottom: '8px' }}>Fotos em Todo o Processo</div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  Fotos anexadas desde a recepção até a entrega final, sincronizadas no PostgreSQL e disponíveis em todos os planos.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Atalho F2: Modal Global de Novo Atendimento */}
      {modalNovoAtendGlobal && (
        <NovoAtendimentoModal
          onClose={() => setModalNovoAtendGlobal(false)}
          onSuccess={() => {
            setModalNovoAtendGlobal(false);
            setRefreshAtendKey((k) => k + 1);
            setAbaAtiva('ATENDIMENTOS');
          }}
        />
      )}

      {/* Atalho F1: Modal Guia Rápido de Teclas de Atalho */}
      {modalAtalhos && (
        <div
          onClick={() => setModalAtalhos(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1600,
            padding: '16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel"
            style={{ width: '100%', maxWidth: '560px', padding: '24px', background: 'var(--bg-surface)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '1.12rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Keyboard size={20} color="var(--primary)" /> Teclas de Atalho do Vortex Auto
              </h3>
              <button type="button" onClick={() => setModalAtalhos(false)} className="btn btn-secondary" style={{ padding: '4px 8px' }}>
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.84rem' }}>
              {[
                { tecla: 'F1', desc: 'Abrir / fechar este guia rápido de atalhos' },
                { tecla: 'F2', desc: 'Abrir Novo Atendimento (Recepção) de qualquer tela' },
                { tecla: 'F3', desc: 'No Orçamento: abrir busca rápida da Tabela de Serviços' },
                { tecla: 'F4', desc: 'No Orçamento: abrir busca rápida do Cadastro de Peças' },
                { tecla: 'F6', desc: 'Acessar cadastro de Clientes & Veículos' },
                { tecla: 'F7', desc: 'Acessar cadastro de Serviços' },
                { tecla: 'F8', desc: planoAtivo === 'BASICO' ? 'Acessar cadastro de Peças' : 'Acessar Estoque & Peças' },
                { tecla: 'F9', desc: 'Acessar módulo Financeiro (Receber, Pagar, Caixa e Comissões)' },
                { tecla: 'F10', desc: 'No Orçamento: salvar a versão do orçamento' },
                { tecla: 'ESC', desc: 'Fechar janela ou busca rápida aberta' },
              ].map((item) => (
                <div
                  key={item.tecla}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <span style={{ color: 'var(--text-main)' }}>{item.desc}</span>
                  <kbd
                    style={{
                      background: 'var(--primary-glow)',
                      color: 'var(--primary)',
                      border: '1px solid var(--primary)',
                      borderRadius: '6px',
                      padding: '2px 10px',
                      fontWeight: 800,
                      fontFamily: 'monospace',
                      fontSize: '0.8rem',
                      flexShrink: 0,
                    }}
                  >
                    {item.tecla}
                  </kbd>
                </div>
              ))}
            </div>

            <p style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '12px' }}>
              * As teclas <strong>F5</strong> (Recarregar) e <strong>F11</strong> (Tela cheia) do navegador foram preservadas normalmente.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <DemoPlanProvider>
        <AppContent />
      </DemoPlanProvider>
    </ThemeProvider>
  );
};
