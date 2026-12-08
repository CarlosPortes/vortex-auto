import React, { createContext, useContext, useState } from 'react';
import { PlanoSistema } from '../types';
import { apiRequest } from '../api';

interface DemoPlanContextData {
  planoAtivo: PlanoSistema;
  comFotos: boolean;
  empresaAtivaId: string | null;
  setPlanoAtivo: (plano: PlanoSistema, persistirNoBanco?: boolean) => void;
  setComFotos: (comFotos: boolean, persistirNoBanco?: boolean) => void;
  sincronizarComSessao: (empresaId: string, plano?: PlanoSistema, comFotos?: boolean) => void;
  isAbaPermitida: (aba: string) => boolean;
  infoPlano: {
    nome: string;
    tagline: string;
    badgeCor: string;
    corHex: string;
    descricao: string;
    destaques: string[];
    naoInclui: string[];
  };
}

const PLANOS_INFO: Record<PlanoSistema, DemoPlanContextData['infoPlano']> = {
  BASICO: {
    nome: 'Plano Básico',
    tagline: 'Adeus Planilhas & Cadernos',
    badgeCor: 'badge-green',
    corHex: '#10b981',
    descricao: 'Ideal para a oficina que quer agilidade imediata. Substitui a planilha em 10 minutos com foco em Recepção, OS sem burocracia de estoque e Fechamento com taxas de maquininha embutidas.',
    destaques: [
      'Recepção ágil: Placa, cliente, odômetro, fotos e assinatura',
      'Cadastro de Serviços e Cadastro de Peças (sem controle de saldo/estoque)',
      'Orçamento profissional em PDF + envio via WhatsApp (Evolution API) e E-mail',
      'Fechamento com PIX, Contas a Pagar, Fluxo de Caixa e Taxa de Maquininha',
    ],
    naoInclui: [
      'Controle de saldo, posição de estoque e almoxarifado (WMS)',
      'Compras, importação de XML de NF-e e reposição MRP',
      'Vendas de balcão (PDV)',
      'Relatórios analíticos de BI e DRE avançado',
    ],
  },
  INTERMEDIARIO: {
    nome: 'Plano Intermediário',
    tagline: 'Gestão Eficiente & Controle de Estoque',
    badgeCor: 'badge-amber',
    corHex: '#f59e0b',
    descricao: 'Para a oficina que busca estancar perdas de peças e ter controle real do almoxarifado. Inclui todo o Básico mais catálogo completo de peças, baixas automáticas na OS e saldo mínimo.',
    destaques: [
      'Tudo do Plano Básico',
      'Controle integrado de estoque e catálogo de peças',
      'Baixa automática de peças aplicadas nas Ordens de Serviço',
      'Alerta de estoque mínimo e reposição preventiva',
      'Base cadastral completa de Clientes & Veículos',
    ],
    naoInclui: [
      'Importação automática de XML de compras e MRP',
      'Vendas diretas de balcão (PDV sem veículo)',
      'Relatórios avançados de produtividade mecânica e BI',
    ],
  },
  AVANCADO: {
    nome: 'Plano Avançado',
    tagline: 'ERP Automotivo Completo & Indústria 4.0',
    badgeCor: 'badge-blue',
    corHex: '#0ea5e9',
    descricao: 'Gestão 360° total da oficina mecânica. Inclui importação de NF-e com conferência inteligente, compras MRP, vendas balcão (PDV), WMS, BI completo de produtividade e auditoria.',
    destaques: [
      'Tudo do Plano Intermediário',
      'Compras & Reposição Inteligente MRP (Importador de XML NF-e)',
      'Vendas Balcão (PDV) diretas para clientes avulsos',
      'WMS com endereçamento de prateleiras e código de barras',
      'Relatórios & BI Executivo (Margem, Produtividade, DRE)',
      'Auditoria Rastreável completa (ISO/Compliance)',
    ],
    naoInclui: [],
  },
};

const DemoPlanContext = createContext<DemoPlanContextData>({} as DemoPlanContextData);

export const DemoPlanProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [planoAtivo, setPlanoAtivoState] = useState<PlanoSistema>(() => {
    const salvo = localStorage.getItem('vortex_demo_plano');
    if (salvo === 'BASICO' || salvo === 'INTERMEDIARIO' || salvo === 'AVANCADO') {
      return salvo;
    }
    return 'BASICO'; // Inicializa amigável no plano Básico para surpreender na demo
  });

  const [comFotos] = useState<boolean>(true);
  const [empresaAtivaId, setEmpresaAtivaId] = useState<string | null>(null);

  const sincronizarComSessao = (empresaId: string, plano?: PlanoSistema) => {
    setEmpresaAtivaId(empresaId);
    if (plano && ['BASICO', 'INTERMEDIARIO', 'AVANCADO'].includes(plano)) {
      setPlanoAtivoState(plano);
      localStorage.setItem('vortex_demo_plano', plano);
    }
  };

  const setPlanoAtivo = (plano: PlanoSistema, persistirNoBanco = true) => {
    setPlanoAtivoState(plano);
    localStorage.setItem('vortex_demo_plano', plano);
    if (persistirNoBanco && empresaAtivaId) {
      apiRequest(`/admin/oficinas/${empresaAtivaId}/plano`, {
        method: 'PATCH',
        body: JSON.stringify({ planoAssinatura: plano, comFotos: true }),
      }).catch(() => {});
    }
  };

  const setComFotos = (_ativo: boolean) => {
    // Fotos agora são inclusas em todos os planos
  };

  // Regra de Abas Permitidas por Plano
  const isAbaPermitida = (aba: string): boolean => {
    if (
      aba === 'SUPER_ADMIN_OFICINAS' ||
      aba === 'DASHBOARD' ||
      aba === 'CATALOGO_SERVICOS' ||
      aba === 'MINHA_OFICINA'
    ) {
      return true; // Dashboard, Catálogo de Serviços e Minha Oficina/Equipe estão liberados em todos os planos
    }

    if (planoAtivo === 'AVANCADO') {
      return true; // Avançado vê tudo
    }

    if (planoAtivo === 'INTERMEDIARIO') {
      // Intermediário vê: Dashboard, Atendimentos, OS, Estoque, Financeiro, Clientes/Veículos, Serviços, Minha Oficina
      const permitidas = [
        'ATENDIMENTOS',
        'ORDENS_SERVICO',
        'ESTOQUE',
        'FINANCEIRO',
        'CLIENTES_VEICULOS',
      ];
      return permitidas.includes(aba);
    }

    if (planoAtivo === 'BASICO') {
      // Básico vê: Dashboard, Recepção/Kanban, OS, Financeiro, Clientes/Veículos, Serviços, Cadastro de Peças (sem controle de estoque) e Minha Oficina
      const permitidas = [
        'ATENDIMENTOS',
        'ORDENS_SERVICO',
        'ESTOQUE',
        'FINANCEIRO',
        'CLIENTES_VEICULOS',
      ];
      return permitidas.includes(aba);
    }

    return true;
  };

  return (
    <DemoPlanContext.Provider
      value={{
        planoAtivo,
        comFotos,
        empresaAtivaId,
        setPlanoAtivo,
        setComFotos,
        sincronizarComSessao,
        isAbaPermitida,
        infoPlano: PLANOS_INFO[planoAtivo],
      }}
    >
      {children}
    </DemoPlanContext.Provider>
  );
};

export const useDemoPlan = () => useContext(DemoPlanContext);
