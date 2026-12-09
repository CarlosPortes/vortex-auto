import React from 'react';
import { Wrench, Building2, User, LogOut, Crown, Settings, Keyboard } from 'lucide-react';
import { UserTenantContext } from '../types';
import { ThemeSelector } from './ThemeSelector';

interface HeaderProps {
  context: UserTenantContext | null;
  onLogout: () => void;
  onAbrirGestaoOficinas?: () => void;
  onAbrirMinhaOficina?: () => void;
  minhaOficinaAtiva?: boolean;
  onAbrirAtalhos?: () => void;
  onIrInicio?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  context,
  onLogout,
  onAbrirGestaoOficinas,
  onAbrirMinhaOficina,
  minhaOficinaAtiva = false,
  onAbrirAtalhos,
  onIrInicio,
}) => {
  const isOficinaComum = Boolean(context && !context.superAdmin);
  const perfilPrincipal = context?.perfis?.[0]?.replace(/_/g, ' ') || '';

  return (
    <header
      className="glass-panel"
      style={{
        margin: isOficinaComum ? '12px 24px 10px 24px' : '16px 24px',
        padding: isOficinaComum ? '10px 20px' : '14px 24px',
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
          gap: '12px',
          cursor: onIrInicio ? 'pointer' : 'default',
        }}
      >
        {isOficinaComum && context?.logoUrl ? (
          <img
            src={context.logoUrl}
            alt={context.razaoSocialEmpresa}
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              objectFit: 'cover',
              border: '1.5px solid var(--primary)',
            }}
          />
        ) : (
          <div style={{
            width: isOficinaComum ? '36px' : '42px',
            height: isOficinaComum ? '36px' : '42px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, var(--primary), #2563eb)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 18px var(--primary-glow)'
          }}>
            <Wrench size={isOficinaComum ? 18 : 22} color="#ffffff" />
          </div>
        )}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: isOficinaComum ? '1.12rem' : '1.3rem',
                fontWeight: 800,
                fontFamily: 'var(--font-heading)',
                letterSpacing: '-0.02em',
              }}
            >
              {isOficinaComum ? (
                context?.razaoSocialEmpresa
              ) : (
                <>
                  VORTEX <span style={{ color: 'var(--primary)' }}>AUTO</span>
                </>
              )}
            </span>
            {context?.superAdmin && <span className="badge badge-blue">SuperAdmin</span>}
          </div>
          {!isOficinaComum && (
            <span style={{ fontSize: '0.76rem', color: 'var(--text-dim)' }}>
              Plataforma SaaS para Gestão de Oficinas Mecânicas
            </span>
          )}
        </div>
      </div>

      {/* Actions & User */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        {context && onAbrirAtalhos && (
          <button
            type="button"
            onClick={onAbrirAtalhos}
            className="btn btn-secondary"
            title="Guia de teclas de atalho (F1)"
            style={{ padding: '7px 10px', fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: '5px' }}
          >
            <Keyboard size={15} color="var(--primary)" />
            <span>F1</span>
          </button>
        )}

        <ThemeSelector compact={isOficinaComum} />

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
                className={`btn ${minhaOficinaAtiva ? 'btn-primary' : 'btn-secondary'}`}
                title="Dados da Oficina, Logotipo, Equipe, Permissões e WhatsApp"
                style={{
                  padding: '7px 12px',
                  fontSize: '0.79rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Settings size={15} color={minhaOficinaAtiva ? '#ffffff' : 'var(--primary)'} />
                Minha Oficina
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
                      width: '28px',
                      height: '28px',
                      borderRadius: '8px',
                      objectFit: 'cover',
                      border: '1px solid var(--primary)',
                    }}
                  />
                ) : (
                  <Building2 size={18} color="var(--primary)" />
                )}
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{context.razaoSocialEmpresa}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Ambiente Conectado</div>
                </div>
              </div>
            )}

            {/* User Info (discreto e limpo) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                paddingLeft: '8px',
                borderLeft: '1px solid var(--border-subtle)',
                marginLeft: '2px',
              }}
            >
              <div
                title={perfilPrincipal ? `${context.nomeUsuario} (${perfilPrincipal})` : context.nomeUsuario}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: 'var(--primary-glow)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid var(--border-subtle)',
                  flexShrink: 0,
                }}
              >
                <User size={15} color="var(--primary)" />
              </div>
              <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)' }}>
                  {context.nomeUsuario}
                </div>
                {perfilPrincipal && (
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)', textTransform: 'capitalize' }}>
                    {perfilPrincipal.toLowerCase()}
                  </div>
                )}
              </div>

              <button
                onClick={onLogout}
                className="btn btn-secondary"
                title="Sair do sistema"
                style={{ padding: '7px 8px', marginLeft: '2px' }}
              >
                <LogOut size={15} />
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
};
