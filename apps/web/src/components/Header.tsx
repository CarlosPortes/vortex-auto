import React from 'react';
import { Wrench, Building2, User, LogOut, ShieldCheck, Crown, Settings, Keyboard } from 'lucide-react';
import { UserTenantContext } from '../types';
import { ThemeSelector } from './ThemeSelector';

interface HeaderProps {
  context: UserTenantContext | null;
  onLogout: () => void;
  onAbrirGestaoOficinas?: () => void;
  onAbrirMinhaOficina?: () => void;
  onAbrirAtalhos?: () => void;
  onIrInicio?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  context,
  onLogout,
  onAbrirGestaoOficinas,
  onAbrirMinhaOficina,
  onAbrirAtalhos,
  onIrInicio,
}) => {
  return (
    <header
      className="glass-panel"
      style={{
        margin: '16px 24px',
        padding: '14px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        position: 'relative',
        zIndex: 500,
      }}
    >
      {/* Brand */}
      <div
        onClick={onIrInicio}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          cursor: onIrInicio ? 'pointer' : 'default',
        }}
      >
        {context && !context.superAdmin && context.logoUrl ? (
          <img
            src={context.logoUrl}
            alt={context.razaoSocialEmpresa}
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              objectFit: 'cover',
              border: '2px solid var(--primary)',
            }}
          />
        ) : (
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, var(--primary), #2563eb)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 20px var(--primary-glow)'
          }}>
            <Wrench size={22} color="#ffffff" />
          </div>
        )}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '1.3rem', fontWeight: 800, fontFamily: 'var(--font-heading)', letterSpacing: '-0.03em' }}>
              {context && !context.superAdmin ? (
                context.razaoSocialEmpresa
              ) : (
                <>
                  VORTEX <span style={{ color: 'var(--primary)' }}>AUTO</span>
                </>
              )}
            </span>
            {context?.superAdmin && <span className="badge badge-blue">SuperAdmin</span>}
          </div>
          <span style={{ fontSize: '0.76rem', color: 'var(--text-dim)' }}>
            {context && !context.superAdmin
              ? 'Gestão de Oficina • Vortex Auto'
              : 'Plataforma SaaS para Gestão de Oficinas Mecânicas'}
          </span>
        </div>
      </div>

      {/* Tenant Context Indicator + Theme Selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        {context && onAbrirAtalhos && (
          <button
            type="button"
            onClick={onAbrirAtalhos}
            className="btn btn-secondary"
            title="Ver lista de teclas de atalho (F1)"
            style={{ padding: '7px 11px', fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Keyboard size={14} color="var(--primary)" /> Atalhos (F1)
          </button>
        )}
        <ThemeSelector />

        {context && (
          <>
            {onAbrirGestaoOficinas && (
              <button
                type="button"
                onClick={onAbrirGestaoOficinas}
                className="btn btn-secondary"
                title="Gerenciar todas as oficinas cadastradas e definir o plano de cada uma"
                style={{
                  padding: '8px 14px',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  border: '1px solid rgba(245, 158, 11, 0.45)',
                  background: 'rgba(245, 158, 11, 0.1)',
                  color: 'var(--accent-amber)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                }}
              >
                <Crown size={15} />
                Oficinas & Planos
              </button>
            )}

            {onAbrirMinhaOficina && (
              <button
                type="button"
                onClick={onAbrirMinhaOficina}
                className="btn btn-secondary"
                title="Dados da Oficina, Logotipo, Usuários e Permissões"
                style={{
                  padding: '8px 14px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                }}
              >
                <Settings size={15} color="var(--primary)" />
                Minha Oficina & Equipe
              </button>
            )}

            {context.superAdmin && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                background: 'var(--bg-subtle)',
                padding: '7px 14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)'
              }}>
                {context.logoUrl ? (
                  <img
                    src={context.logoUrl}
                    alt={context.razaoSocialEmpresa}
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '8px',
                      objectFit: 'cover',
                      border: '1px solid var(--primary)',
                    }}
                  />
                ) : (
                  <Building2 size={18} color="var(--primary)" />
                )}
                <div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{context.razaoSocialEmpresa}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Ambiente Conectado</div>
                </div>
              </div>
            )}

            {/* User Info */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'var(--primary-glow)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--border-subtle)'
              }}>
                <User size={17} color="var(--primary)" />
              </div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}>
                  {context.nomeUsuario}
                  <ShieldCheck size={14} color="var(--accent-green)" />
                </div>
                <div style={{ display: 'flex', gap: '4px', marginTop: '2px' }}>
                  {context.perfis.slice(0, 2).map((p) => (
                    <span key={p} className="badge badge-purple" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>
                      {p.replace('_', ' ')}
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={onLogout}
                className="btn btn-secondary"
                title="Encerrar Sessão"
                style={{ padding: '8px', marginLeft: '4px' }}
              >
                <LogOut size={16} />
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
};
