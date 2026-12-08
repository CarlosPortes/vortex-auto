import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Trash2,
  Printer,
  MessageCircle,
  Mail,
  Send,
  CheckCircle2,
  Search,
  Wrench,
  Package,
  CreditCard,
  X,
  Keyboard,
} from 'lucide-react';
import {
  Atendimento,
  VersaoOrcamento,
  ServicoCatalogo,
  Produto,
  ParcelaPagamentoOrcamento,
} from '../types';
import { apiRequest } from '../api';

interface EmpresaDadosPdf {
  razaoSocial: string;
  nomeFantasia?: string | null;
  cnpj: string;
  inscricaoEstadual?: string | null;
  telefone: string;
  email?: string | null;
  endereco?: string | null;
  cidade: string;
  uf: string;
  logoUrl?: string | null;
  evolutionApiUrl?: string | null;
  evolutionInstance?: string | null;
}

interface ItemRascunho {
  descricao: string;
  quantidade: number;
  unidadeMedida: string;
  valorUnitario: number;
}

interface OrcamentoProfissionalSectionProps {
  atendimento: Atendimento;
  versoes: VersaoOrcamento[];
  catalogoServicos: ServicoCatalogo[];
  isObjetoBancada: boolean;
  onAtualizado: () => void;
  onIrAprovacao: (versao: VersaoOrcamento) => void;
  onFeedback: (tipo: 'sucesso' | 'erro', texto: string) => void;
}

const FORMAS_PAGAMENTO_LABEL: Record<string, string> = {
  PIX: 'PIX (Instantâneo)',
  TRANSFERENCIA: 'Transferência Bancária / TED',
  CARTAO_CREDITO: 'Cartão de Crédito',
  CARTAO_DEBITO: 'Cartão de Débito',
  BOLETO: 'Boleto Bancário',
  DINHEIRO: 'Dinheiro em Espécie',
};

const fmtBRL = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0));

function gerarParcelasAuto(total: number, qtd: number, dataPrimeiroVenc: string): ParcelaPagamentoOrcamento[] {
  const n = Math.max(1, Math.min(12, qtd));
  const base = dataPrimeiroVenc ? new Date(`${dataPrimeiroVenc}T12:00:00`) : new Date();
  const valorBase = Math.floor((total / n) * 100) / 100;
  const dif = Math.round((total - valorBase * n) * 100) / 100;

  return Array.from({ length: n }, (_, idx) => {
    const dt = new Date(base);
    dt.setMonth(dt.getMonth() + idx);
    const val = idx === 0 ? Math.round((valorBase + dif) * 100) / 100 : valorBase;
    return {
      numero: idx + 1,
      dataVencimento: dt.toISOString().slice(0, 10),
      valor: Math.max(0, val),
    };
  });
}

export const OrcamentoProfissionalSection: React.FC<OrcamentoProfissionalSectionProps> = ({
  atendimento,
  versoes,
  catalogoServicos,
  isObjetoBancada,
  onAtualizado,
  onIrAprovacao,
  onFeedback,
}) => {
  const [criandoVersao, setCriandoVersao] = useState(false);
  const [salvandoOrc, setSalvandoOrc] = useState(false);
  const [enviandoWhatsId, setEnviandoWhatsId] = useState<string | null>(null);

  // Dados completos da Oficina (para cabeçalho PDF e Evolution API) e tabela de Peças
  const [empresaDados, setEmpresaDados] = useState<EmpresaDadosPdf | null>(null);
  const [catalogoPecas, setCatalogoPecas] = useState<Produto[]>([]);

  // Grupo 1: Serviços
  const [servicosItens, setServicosItens] = useState<ItemRascunho[]>([
    {
      descricao: atendimento.queixaPrincipal || '',
      quantidade: 1,
      unidadeMedida: 'UN',
      valorUnitario: 0,
    },
  ]);
  const [descServTipo, setDescServTipo] = useState<'VALOR' | 'PERCENTUAL'>('VALOR');
  const [descServValor, setDescServValor] = useState<number>(0);

  // Grupo 2: Peças
  const [pecasItens, setPecasItens] = useState<ItemRascunho[]>([]);
  const [descPecTipo, setDescPecTipo] = useState<'VALOR' | 'PERCENTUAL'>('VALOR');
  const [descPecValor, setDescPecValor] = useState<number>(0);

  // Condições Comerciais e Pagamento
  const [validadeDias, setValidadeDias] = useState(10);
  const [obsComerciais, setObsComerciais] = useState('');
  const [formaPagamento, setFormaPagamento] = useState('PIX');
  const [numeroParcelas, setNumeroParcelas] = useState(1);
  const [dataPrimeiroVenc, setDataPrimeiroVenc] = useState(() => new Date().toISOString().slice(0, 10));
  const [parcelasEditaveis, setParcelasEditaveis] = useState<ParcelaPagamentoOrcamento[]>([]);

  // Popups rápidos via F3 (Serviços) e F4 (Peças)
  const [popupBusca, setPopupBusca] = useState<'SERVICOS' | 'PECAS' | null>(null);
  const [termoBuscaPopup, setTermoBuscaPopup] = useState('');
  const inputBuscaPopupRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<EmpresaDadosPdf>('/admin/empresa'),
      apiRequest<Produto[]>('/produtos'),
    ]).then(([resEmp, resProd]) => {
      if (resEmp.sucesso && resEmp.dados) setEmpresaDados(resEmp.dados);
      if (resProd.sucesso && Array.isArray(resProd.dados)) setCatalogoPecas(resProd.dados);
    });
  }, []);

  // Cálculos ao vivo dos 2 grupos + resumo geral
  const subtotalServicos = servicosItens.reduce(
    (acc, it) => acc + (Number(it.quantidade) || 0) * (Number(it.valorUnitario) || 0),
    0
  );
  const descontoServicosReais =
    descServTipo === 'PERCENTUAL'
      ? Math.round(((subtotalServicos * Math.min(100, Math.max(0, Number(descServValor) || 0))) / 100) * 100) / 100
      : Math.min(subtotalServicos, Math.max(0, Number(descServValor) || 0));
  const totalServicos = Math.max(0, Math.round((subtotalServicos - descontoServicosReais) * 100) / 100);

  const subtotalPecas = pecasItens.reduce(
    (acc, it) => acc + (Number(it.quantidade) || 0) * (Number(it.valorUnitario) || 0),
    0
  );
  const descontoPecasReais =
    descPecTipo === 'PERCENTUAL'
      ? Math.round(((subtotalPecas * Math.min(100, Math.max(0, Number(descPecValor) || 0))) / 100) * 100) / 100
      : Math.min(subtotalPecas, Math.max(0, Number(descPecValor) || 0));
  const totalPecas = Math.max(0, Math.round((subtotalPecas - descontoPecasReais) * 100) / 100);

  const totalGeral = Math.round((totalServicos + totalPecas) * 100) / 100;
  const economiaTotal = Math.round((descontoServicosReais + descontoPecasReais) * 100) / 100;

  // Regenera parcelas automaticamente quando total, quantidade ou 1º vencimento mudam
  useEffect(() => {
    setParcelasEditaveis(gerarParcelasAuto(totalGeral, numeroParcelas, dataPrimeiroVenc));
  }, [totalGeral, numeroParcelas, dataPrimeiroVenc]);

  // Foco automático no input do popup F3/F4
  useEffect(() => {
    if (popupBusca) {
      setTermoBuscaPopup('');
      setTimeout(() => inputBuscaPopupRef.current?.focus(), 40);
    }
  }, [popupBusca]);

  // Atalhos de Teclado contextuais no Orçamento: F3 (Serviços), F4 (Peças), F10 (Salvar), ESC (Fechar popup)
  useEffect(() => {
    if (!criandoVersao) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F3') {
        e.preventDefault();
        e.stopPropagation();
        setPopupBusca('SERVICOS');
      } else if (e.key === 'F4') {
        e.preventDefault();
        e.stopPropagation();
        setPopupBusca('PECAS');
      } else if (e.key === 'F10') {
        e.preventDefault();
        e.stopPropagation();
        salvarVersaoOrcamento();
      } else if (e.key === 'Escape' && popupBusca) {
        e.preventDefault();
        e.stopPropagation();
        setPopupBusca(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [criandoVersao, popupBusca, servicosItens, pecasItens, descServTipo, descServValor, descPecTipo, descPecValor, formaPagamento, numeroParcelas, parcelasEditaveis, validadeDias, obsComerciais]);

  const inserirServicoDaTabela = (srv: ServicoCatalogo) => {
    setServicosItens((prev) => {
      // Se só houver 1 linha vazia com valor 0, substitui
      if (prev.length === 1 && !prev[0].descricao.trim() && prev[0].valorUnitario === 0) {
        return [{ descricao: srv.nome, quantidade: 1, unidadeMedida: 'UN', valorUnitario: Number(srv.valorSugerido) || 0 }];
      }
      return [...prev, { descricao: srv.nome, quantidade: 1, unidadeMedida: 'UN', valorUnitario: Number(srv.valorSugerido) || 0 }];
    });
    setPopupBusca(null);
  };

  const inserirPecaDaTabela = (prod: Produto) => {
    setPecasItens((prev) => [
      ...prev,
      {
        descricao: `${prod.codigo ? `[${prod.codigo}] ` : ''}${prod.descricao}${prod.marca ? ` (${prod.marca})` : ''}`,
        quantidade: 1,
        unidadeMedida: prod.unidadeMedida || 'UN',
        valorUnitario: Number(prod.precoVenda) || 0,
      },
    ]);
    setPopupBusca(null);
  };

  const salvarVersaoOrcamento = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const itensServValidos = servicosItens
      .filter((it) => it.descricao.trim())
      .map((it) => ({
        tipo: 'SERVICO' as const,
        descricao: it.descricao.trim(),
        quantidade: Number(it.quantidade) || 1,
        unidadeMedida: it.unidadeMedida || 'UN',
        valorUnitario: Number(it.valorUnitario) || 0,
        valorDesconto: 0,
      }));

    const itensPecValidos = pecasItens
      .filter((it) => it.descricao.trim())
      .map((it) => ({
        tipo: 'PECA' as const,
        descricao: it.descricao.trim(),
        quantidade: Number(it.quantidade) || 1,
        unidadeMedida: it.unidadeMedida || 'UN',
        valorUnitario: Number(it.valorUnitario) || 0,
        valorDesconto: 0,
      }));

    const todosItens = [...itensServValidos, ...itensPecValidos];
    if (todosItens.length === 0) {
      onFeedback('erro', 'Informe pelo menos um serviço ou peça no orçamento.');
      return;
    }

    setSalvandoOrc(true);
    const res = await apiRequest(`/atendimentos/${atendimento.id}/orcamentos`, {
      method: 'POST',
      body: JSON.stringify({
        validadeDias: Number(validadeDias) || 10,
        observacoesComerciais: obsComerciais.trim() || undefined,
        descontoServicosTipo: descServTipo,
        descontoServicosValor: Number(descServValor) || 0,
        descontoPecasTipo: descPecTipo,
        descontoPecasValor: Number(descPecValor) || 0,
        formaPagamento,
        numeroParcelas: Number(numeroParcelas) || 1,
        parcelasPagamento: parcelasEditaveis,
        itens: todosItens,
      }),
    });

    setSalvandoOrc(false);
    if (res.sucesso) {
      setCriandoVersao(false);
      onFeedback('sucesso', 'Nova versão de orçamento gerada com sucesso!');
      onAtualizado();
    } else {
      onFeedback('erro', res.mensagem || 'Falha ao salvar orçamento.');
    }
  };

  const montarTextoProposta = (v: VersaoOrcamento) => {
    const servicos = v.itens.filter((i) => i.tipo === 'SERVICO');
    const pecas = v.itens.filter((i) => i.tipo === 'PECA');
    const subServ = servicos.reduce((a, i) => a + Number(i.valorTotal), 0);
    const subPec = pecas.reduce((a, i) => a + Number(i.valorTotal), 0);
    const nomeOficina = empresaDados?.nomeFantasia || empresaDados?.razaoSocial || 'Nossa Oficina';

    const alvo = isObjetoBancada
      ? `*Objeto / Item:* ${atendimento.veiculo.modelo} (${atendimento.veiculo.placa})`
      : `*Veículo:* ${atendimento.veiculo.marca} ${atendimento.veiculo.modelo} — Placa *${atendimento.veiculo.placa}*`;

    const linhas: string[] = [
      `*${nomeOficina}* — ORÇAMENTO #${v.numeroVersao} (${atendimento.codigoFormatado})`,
      `Olá, *${atendimento.cliente.nomeRazao}*! Segue a proposta detalhada:`,
      '',
      alvo,
      '',
    ];

    if (servicos.length > 0) {
      linhas.push('*🔧 SERVIÇOS:*');
      servicos.forEach((it, idx) => {
        linhas.push(`${idx + 1}. ${it.descricao} (${Number(it.quantidade)} ${it.unidadeMedida}) — ${fmtBRL(Number(it.valorTotal))}`);
      });
      if (subServ > Number(v.valorTotalServicos)) {
        linhas.push(`Subtotal Serviços: ${fmtBRL(subServ)} | Desconto: -${fmtBRL(subServ - Number(v.valorTotalServicos))}`);
      }
      linhas.push(`*Total Serviços: ${fmtBRL(Number(v.valorTotalServicos))}*`);
      linhas.push('');
    }

    if (pecas.length > 0) {
      linhas.push('*📦 PEÇAS UTILIZADAS:*');
      pecas.forEach((it, idx) => {
        linhas.push(`${idx + 1}. ${it.descricao} (${Number(it.quantidade)} ${it.unidadeMedida}) — ${fmtBRL(Number(it.valorTotal))}`);
      });
      if (subPec > Number(v.valorTotalPecas)) {
        linhas.push(`Subtotal Peças: ${fmtBRL(subPec)} | Desconto: -${fmtBRL(subPec - Number(v.valorTotalPecas))}`);
      }
      linhas.push(`*Total Peças: ${fmtBRL(Number(v.valorTotalPecas))}*`);
      linhas.push('');
    }

    linhas.push('*💰 RESUMO DO ORÇAMENTO:*');
    linhas.push(`• Serviços: ${fmtBRL(Number(v.valorTotalServicos))}`);
    linhas.push(`• Peças: ${fmtBRL(Number(v.valorTotalPecas))}`);
    linhas.push(`• *TOTAL GERAL: ${fmtBRL(Number(v.valorTotalFinal))}*`);

    if (v.formaPagamento) {
      linhas.push('');
      linhas.push(`*💳 PAGAMENTO:* ${FORMAS_PAGAMENTO_LABEL[v.formaPagamento] || v.formaPagamento} (${v.numeroParcelas || 1}x)`);
      if (Array.isArray(v.parcelasPagamento) && v.parcelasPagamento.length > 0) {
        v.parcelasPagamento.forEach((p) => {
          const dtBr = p.dataVencimento ? new Date(`${p.dataVencimento}T12:00:00`).toLocaleDateString('pt-BR') : '-';
          linhas.push(`  - ${p.numero}ª parcela (${dtBr}): ${fmtBRL(p.valor)}`);
        });
      }
    }

    if (v.validadeDias) linhas.push(`\n*Validade:* ${v.validadeDias} dia(s)`);
    if (v.observacoesComerciais) linhas.push(`*Observações:* ${v.observacoesComerciais}`);
    linhas.push('\nPor favor, confirme a aprovação respondendo esta mensagem para iniciarmos o atendimento!');
    return linhas.join('\n');
  };

  const handleEnviarWhatsAppEvolution = async (v: VersaoOrcamento) => {
    setEnviandoWhatsId(v.id);
    const mensagem = montarTextoProposta(v);

    const res = await apiRequest<any>(`/orcamentos/versoes/${v.id}/enviar-whatsapp`, {
      method: 'POST',
      body: JSON.stringify({
        telefoneDestino: atendimento.cliente.telefone,
        mensagem,
      }),
    });

    setEnviandoWhatsId(null);

    if (res.sucesso && (res as any).enviadoViaEvolution) {
      onFeedback('sucesso', res.mensagem || 'Orçamento enviado pelo WhatsApp (Evolution API)!');
      onAtualizado();
    } else if ((res as any).whatsappUrl) {
      window.open((res as any).whatsappUrl, '_blank', 'noopener,noreferrer');
      onFeedback(
        res.sucesso ? 'sucesso' : 'erro',
        res.mensagem || 'WhatsApp Web aberto com o orçamento formatado!'
      );
      onAtualizado();
    } else {
      onFeedback('erro', res.mensagem || 'Não foi possível enviar o orçamento pelo WhatsApp.');
    }
  };

  const handleEnviarEmail = (v: VersaoOrcamento) => {
    const emailCliente = atendimento.cliente.email || '';
    const nomeOficina = empresaDados?.nomeFantasia || empresaDados?.razaoSocial || 'Oficina';
    const assunto = `Orçamento ${atendimento.codigoFormatado} (v${v.numeroVersao}) — ${nomeOficina}`;
    const corpo = montarTextoProposta(v).replace(/\*/g, '');
    const mailtoUrl = `mailto:${encodeURIComponent(emailCliente)}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
    window.location.href = mailtoUrl;
  };

  const handleMarcarApresentada = async (versaoId: string) => {
    const res = await apiRequest(`/orcamentos/versoes/${versaoId}/apresentar`, { method: 'POST' });
    if (res.sucesso) {
      onFeedback('sucesso', 'Orçamento marcado como apresentado! Status: Aguardando Aprovação.');
      onAtualizado();
    } else {
      onFeedback('erro', res.mensagem || 'Falha ao apresentar orçamento.');
    }
  };

  // Geração de PDF Profissional A4 com layout solicitado pelo usuário
  const handleGerarPdfOrcamento = (v: VersaoOrcamento) => {
    const emp = empresaDados;
    const servicos = v.itens.filter((i) => i.tipo === 'SERVICO');
    const pecas = v.itens.filter((i) => i.tipo === 'PECA');
    const subServ = servicos.reduce((a, i) => a + Number(i.valorTotal), 0);
    const descServ = Math.max(0, Math.round((subServ - Number(v.valorTotalServicos)) * 100) / 100);
    const subPec = pecas.reduce((a, i) => a + Number(i.valorTotal), 0);
    const descPec = Math.max(0, Math.round((subPec - Number(v.valorTotalPecas)) * 100) / 100);

    const logoHtml = emp?.logoUrl
      ? `<img src="${emp.logoUrl}" alt="Logo" style="width:92px;height:92px;object-fit:contain;border-radius:10px;border:1px solid #e2e8f0;padding:4px;background:#fff;" />`
      : `<div style="width:92px;height:92px;border-radius:10px;background:#0f172a;color:#38bdf8;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:28px;">${(emp?.nomeFantasia || emp?.razaoSocial || 'VA').slice(0, 2).toUpperCase()}</div>`;

    const enderecoCompleto = [emp?.endereco, emp?.cidade && emp?.uf ? `${emp.cidade} - ${emp.uf}` : emp?.cidade]
      .filter(Boolean)
      .join(' • ');

    const rowsServicos = servicos.length
      ? servicos
          .map(
            (it, idx) => `
          <tr>
            <td style="text-align:center">${idx + 1}</td>
            <td>${it.descricao}</td>
            <td style="text-align:center">${Number(it.quantidade)} ${it.unidadeMedida}</td>
            <td style="text-align:right">${fmtBRL(Number(it.valorUnitario))}</td>
            <td style="text-align:right;font-weight:700">${fmtBRL(Number(it.valorTotal))}</td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:10px">Nenhum serviço lançado neste orçamento.</td></tr>`;

    const rowsPecas = pecas.length
      ? pecas
          .map(
            (it, idx) => `
          <tr>
            <td style="text-align:center">${idx + 1}</td>
            <td>${it.descricao}</td>
            <td style="text-align:center">${Number(it.quantidade)} ${it.unidadeMedida}</td>
            <td style="text-align:right">${fmtBRL(Number(it.valorUnitario))}</td>
            <td style="text-align:right;font-weight:700">${fmtBRL(Number(it.valorTotal))}</td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:10px">Nenhuma peça lançada neste orçamento.</td></tr>`;

    const parcelas = Array.isArray(v.parcelasPagamento) ? v.parcelasPagamento : [];
    const rowsParcelas = parcelas.length
      ? `<table class="tbl" style="margin-top:8px;">
           <thead><tr><th>Parcela</th><th>Data de Vencimento</th><th style="text-align:right">Valor</th></tr></thead>
           <tbody>
             ${parcelas
               .map(
                 (p) => `
                 <tr>
                   <td>${p.numero}ª Parcela</td>
                   <td>${p.dataVencimento ? new Date(`${p.dataVencimento}T12:00:00`).toLocaleDateString('pt-BR') : '-'}</td>
                   <td style="text-align:right;font-weight:700">${fmtBRL(p.valor)}</td>
                 </tr>`
               )
               .join('')}
           </tbody>
         </table>`
      : '';

    const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Orçamento ${atendimento.codigoFormatado} - v${v.numeroVersao}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 22px; background: #fff; font-size: 12.5px; line-height: 1.45; }
    .container { max-width: 820px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 18px; border-bottom: 2.5px solid #0f172a; padding-bottom: 14px; margin-bottom: 16px; }
    .header-left { display: flex; gap: 16px; align-items: center; }
    .emp-lines { display: flex; flex-direction: column; gap: 2px; }
    .emp-nome { font-size: 18px; font-weight: 900; color: #0f172a; }
    .emp-sub { font-size: 12px; color: #334155; }
    .doc-box { text-align: right; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; min-width: 185px; }
    .doc-title { font-size: 15px; font-weight: 900; color: #0284c7; }
    .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; margin-bottom: 14px; }
    .card-title { font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; color: #0284c7; margin: 0 0 8px 0; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 18px; }
    .tbl { width: 100%; border-collapse: collapse; font-size: 12px; }
    .tbl th { background: #f1f5f9; color: #334155; text-align: left; padding: 7px 8px; border-bottom: 1.5px solid #cbd5e1; font-weight: 700; }
    .tbl td { padding: 7px 8px; border-bottom: 1px solid #e2e8f0; }
    .sub-bar { display: flex; justify-content: flex-end; gap: 22px; margin-top: 8px; padding-top: 8px; border-top: 1px dashed #cbd5e1; font-size: 12.5px; }
    .resumo { background: #0f172a; color: #fff; border-radius: 8px; padding: 14px 18px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 14px; }
    .resumo-label { font-size: 10.5px; color: #94a3b8; text-transform: uppercase; }
    .resumo-val { font-size: 17px; font-weight: 800; margin-top: 2px; }
    .sigs { display: flex; justify-content: space-between; gap: 36px; margin-top: 38px; }
    .sig { flex: 1; border-top: 1px solid #334155; padding-top: 6px; text-align: center; font-size: 11.5px; color: #475569; }
    .no-print { text-align: right; margin-top: 18px; }
    .btn-print { background: #0284c7; color: #fff; border: none; padding: 10px 20px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 13px; }
    @media print { .no-print { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-left">
        ${logoHtml}
        <div class="emp-lines">
          <div class="emp-nome">${emp?.nomeFantasia || emp?.razaoSocial || 'Oficina Mecânica'}</div>
          ${emp?.nomeFantasia && emp?.razaoSocial && emp.nomeFantasia !== emp.razaoSocial ? `<div class="emp-sub"><strong>Razão Social:</strong> ${emp.razaoSocial}</div>` : ''}
          ${enderecoCompleto ? `<div class="emp-sub"><strong>Endereço:</strong> ${enderecoCompleto}</div>` : ''}
          <div class="emp-sub"><strong>CNPJ:</strong> ${emp?.cnpj || '—'}${emp?.inscricaoEstadual ? ` &nbsp;|&nbsp; <strong>IE:</strong> ${emp.inscricaoEstadual}` : ''}</div>
          <div class="emp-sub"><strong>Telefone:</strong> ${emp?.telefone || '—'}${emp?.email ? ` &nbsp;|&nbsp; <strong>E-mail:</strong> ${emp.email}` : ''}</div>
        </div>
      </div>
      <div class="doc-box">
        <div class="doc-title">ORÇAMENTO</div>
        <div><strong>Nº ${atendimento.codigoFormatado}</strong> (v${v.numeroVersao})</div>
        <div style="font-size:11px;color:#475569;margin-top:3px;">Emissão: ${new Date(v.criadoEm).toLocaleDateString('pt-BR')}</div>
        <div style="font-size:11px;color:#475569;">Validade: ${v.validadeDias} dia(s)</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Dados do Cliente & ${isObjetoBancada ? 'Objeto do Serviço' : 'Veículo'}</div>
      <div class="grid-2">
        <div><strong>Cliente:</strong> ${atendimento.cliente.nomeRazao}</div>
        <div><strong>CPF / CNPJ:</strong> ${atendimento.cliente.cpfCnpj || '—'}</div>
        <div><strong>Telefone / WhatsApp:</strong> ${atendimento.cliente.telefone || '—'}</div>
        <div><strong>E-mail:</strong> ${atendimento.cliente.email || '—'}</div>
        <div><strong>${isObjetoBancada ? 'Objeto / Peça' : 'Veículo'}:</strong> ${isObjetoBancada ? atendimento.veiculo.modelo : `${atendimento.veiculo.marca} ${atendimento.veiculo.modelo}`}</div>
        <div><strong>${isObjetoBancada ? 'Identificador' : 'Placa'}:</strong> ${atendimento.veiculo.placa}${!isObjetoBancada && atendimento.medicao ? ` &nbsp;|&nbsp; <strong>KM:</strong> ${atendimento.medicao.quilometragem.toLocaleString('pt-BR')} km` : ''}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">1. Serviços Realizados / Mão de Obra</div>
      <table class="tbl">
        <thead>
          <tr><th style="width:36px;text-align:center">#</th><th>Descrição do Serviço</th><th style="width:80px;text-align:center">Qtd</th><th style="width:105px;text-align:right">Unitário</th><th style="width:110px;text-align:right">Total</th></tr>
        </thead>
        <tbody>${rowsServicos}</tbody>
      </table>
      <div class="sub-bar">
        <span>Subtotal Serviços: <strong>${fmtBRL(subServ)}</strong></span>
        <span>Desconto Serviços: <strong style="color:#b45309">-${fmtBRL(descServ)}${v.descontoServicosTipo === 'PERCENTUAL' && Number(v.descontoServicosValor) > 0 ? ` (${v.descontoServicosValor}%)` : ''}</strong></span>
        <span>Total Serviços: <strong style="color:#0284c7">${fmtBRL(Number(v.valorTotalServicos))}</strong></span>
      </div>
    </div>

    <div class="card">
      <div class="card-title">2. Peças Utilizadas</div>
      <table class="tbl">
        <thead>
          <tr><th style="width:36px;text-align:center">#</th><th>Descrição da Peça</th><th style="width:80px;text-align:center">Qtd</th><th style="width:105px;text-align:right">Unitário</th><th style="width:110px;text-align:right">Total</th></tr>
        </thead>
        <tbody>${rowsPecas}</tbody>
      </table>
      <div class="sub-bar">
        <span>Subtotal Peças: <strong>${fmtBRL(subPec)}</strong></span>
        <span>Desconto Peças: <strong style="color:#b45309">-${fmtBRL(descPec)}${v.descontoPecasTipo === 'PERCENTUAL' && Number(v.descontoPecasValor) > 0 ? ` (${v.descontoPecasValor}%)` : ''}</strong></span>
        <span>Total Peças: <strong style="color:#0284c7">${fmtBRL(Number(v.valorTotalPecas))}</strong></span>
      </div>
    </div>

    <div class="resumo">
      <div>
        <div class="resumo-label">Total de Serviços</div>
        <div class="resumo-val">${fmtBRL(Number(v.valorTotalServicos))}</div>
      </div>
      <div>
        <div class="resumo-label">Total de Peças</div>
        <div class="resumo-val">${fmtBRL(Number(v.valorTotalPecas))}</div>
      </div>
      <div style="text-align:right">
        <div class="resumo-label" style="color:#38bdf8">Total Geral do Orçamento</div>
        <div class="resumo-val" style="color:#34d399;font-size:21px;">${fmtBRL(Number(v.valorTotalFinal))}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">3. Condições e Opções de Pagamento</div>
      <div class="grid-2">
        <div><strong>Forma de Pagamento:</strong> ${v.formaPagamento ? FORMAS_PAGAMENTO_LABEL[v.formaPagamento] || v.formaPagamento : 'A combinar'}</div>
        <div><strong>Parcelamento:</strong> ${v.numeroParcelas || 1}x</div>
      </div>
      ${rowsParcelas}
      ${v.observacoesComerciais ? `<div style="margin-top:10px;font-size:12px;color:#334155;"><strong>Observações / Garantia:</strong> ${v.observacoesComerciais}</div>` : ''}
    </div>

    <div class="sigs">
      <div class="sig">${emp?.nomeFantasia || emp?.razaoSocial || 'Responsável Técnico / Oficina'}</div>
      <div class="sig">De acordo / Aprovação do Cliente: ${atendimento.cliente.nomeRazao}</div>
    </div>

    <div class="no-print">
      <button class="btn-print" onclick="window.print()">Imprimir / Salvar em PDF</button>
    </div>
  </div>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=900,height=820');
    if (win) {
      win.document.write(html);
      win.document.close();
    }
  };

  const servicosPopupFiltrados = catalogoServicos.filter((s) => {
    const t = termoBuscaPopup.trim().toLowerCase();
    if (!t) return true;
    return s.nome.toLowerCase().includes(t) || s.codigo.toLowerCase().includes(t);
  });

  const pecasPopupFiltradas = catalogoPecas.filter((p) => {
    const t = termoBuscaPopup.trim().toLowerCase();
    if (!t) return true;
    return (
      p.descricao.toLowerCase().includes(t) ||
      p.codigo.toLowerCase().includes(t) ||
      (p.marca || '').toLowerCase().includes(t)
    );
  });

  if (!criandoVersao) {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h4 style={{ fontSize: '1rem', fontWeight: 700 }}>Propostas / Orçamentos do Atendimento</h4>
            <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              Gere PDF profissional com logotipo, envie direto pelo WhatsApp (Evolution API) ou E-mail.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCriandoVersao(true)}
            className="btn btn-primary"
          >
            <Plus size={16} /> Novo Orçamento (Serviços + Peças)
          </button>
        </div>

        {versoes.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-subtle)', borderRadius: 'var(--radius-sm)' }}>
            Nenhum orçamento emitido ainda. Clique em <strong>"Novo Orçamento"</strong> para montar os grupos de Serviços, Peças, Descontos e Pagamento.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {versoes.map((v) => {
              const servicosV = v.itens.filter((i) => i.tipo === 'SERVICO');
              const pecasV = v.itens.filter((i) => i.tipo === 'PECA');
              const parcelasV = Array.isArray(v.parcelasPagamento) ? v.parcelasPagamento : [];

              return (
                <div
                  key={v.id}
                  style={{
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-md)',
                    padding: '18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--primary)' }}>
                        Orçamento v{v.numeroVersao}
                      </span>
                      <span className="badge badge-purple">{v.status}</span>
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        • Validade {v.validadeDias}d
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '1.18rem', fontWeight: 800, color: '#10b981', marginRight: '6px' }}>
                        {fmtBRL(Number(v.valorTotalFinal))}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleGerarPdfOrcamento(v)}
                        className="btn btn-secondary"
                        style={{ fontSize: '0.76rem', padding: '6px 10px' }}
                        title="Gerar documento PDF profissional com logo e dados da oficina"
                      >
                        <Printer size={14} /> PDF / Imprimir
                      </button>

                      <button
                        type="button"
                        disabled={enviandoWhatsId === v.id}
                        onClick={() => handleEnviarWhatsAppEvolution(v)}
                        className="btn btn-primary"
                        style={{ fontSize: '0.76rem', padding: '6px 10px', background: '#16a34a', borderColor: '#16a34a' }}
                        title={
                          empresaDados?.evolutionApiUrl
                            ? 'Enviar automaticamente via Evolution API'
                            : 'Enviar via WhatsApp Web (configure Evolution API em Minha Oficina para disparo direto)'
                        }
                      >
                        <MessageCircle size={14} />{' '}
                        {enviandoWhatsId === v.id
                          ? 'Enviando...'
                          : empresaDados?.evolutionApiUrl
                          ? 'WhatsApp (Evolution)'
                          : 'WhatsApp'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEnviarEmail(v)}
                        className="btn btn-secondary"
                        style={{ fontSize: '0.76rem', padding: '6px 10px' }}
                        title="Abrir e-mail pronto com o orçamento"
                      >
                        <Mail size={14} /> E-mail
                      </button>

                      {v.status === 'RASCUNHO' && (
                        <button
                          type="button"
                          onClick={() => handleMarcarApresentada(v.id)}
                          className="btn btn-secondary"
                          style={{ fontSize: '0.76rem', padding: '6px 10px' }}
                        >
                          <Send size={13} /> Apresentar
                        </button>
                      )}

                      {v.status !== 'APROVADA_TOTAL' && (
                        <button
                          type="button"
                          onClick={() => onIrAprovacao(v)}
                          className="btn btn-secondary"
                          style={{ fontSize: '0.76rem', padding: '6px 10px', borderColor: 'var(--primary)', color: 'var(--primary)' }}
                        >
                          <CheckCircle2 size={14} /> Aprovar
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Resumo dos 2 Grupos */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
                    <div style={{ background: 'var(--bg-subtle)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--primary)', marginBottom: '6px' }}>
                        🔧 SERVIÇOS ({servicosV.length}) — {fmtBRL(Number(v.valorTotalServicos))}
                      </div>
                      {servicosV.length === 0 ? (
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Sem serviços.</div>
                      ) : (
                        servicosV.map((it) => (
                          <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', padding: '3px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                            <span>
                              {it.descricao} ({Number(it.quantidade)} {it.unidadeMedida})
                            </span>
                            <strong>{fmtBRL(Number(it.valorTotal))}</strong>
                          </div>
                        ))
                      )}
                    </div>

                    <div style={{ background: 'var(--bg-subtle)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--accent-amber)', marginBottom: '6px' }}>
                        📦 PEÇAS ({pecasV.length}) — {fmtBRL(Number(v.valorTotalPecas))}
                      </div>
                      {pecasV.length === 0 ? (
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Sem peças.</div>
                      ) : (
                        pecasV.map((it) => (
                          <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', padding: '3px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                            <span>
                              {it.descricao} ({Number(it.quantidade)} {it.unidadeMedida})
                            </span>
                            <strong>{fmtBRL(Number(it.valorTotal))}</strong>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Condições de Pagamento */}
                  {(v.formaPagamento || parcelasV.length > 0) && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
                      <span>
                        <strong>Pagamento:</strong> {v.formaPagamento ? FORMAS_PAGAMENTO_LABEL[v.formaPagamento] || v.formaPagamento : 'A combinar'} ({v.numeroParcelas || 1}x)
                      </span>
                      {parcelasV.slice(0, 4).map((p) => (
                        <span key={p.numero} className="badge badge-gray" style={{ fontSize: '0.7rem' }}>
                          {p.numero}ª: {p.dataVencimento ? new Date(`${p.dataVencimento}T12:00:00`).toLocaleDateString('pt-BR') : '-'} ({fmtBRL(p.valor)})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // FORMULÁRIO COMPLETO DE NOVO ORÇAMENTO (2 GRUPOS + DESCONTOS R$/% + RESUMO + PAGAMENTO + ATALHOS F3/F4/F10)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h4 style={{ fontSize: '1.05rem', fontWeight: 800 }}>Elaboração de Orçamento Profissional</h4>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '2px' }}>
            <Keyboard size={13} color="var(--primary)" />
            <span>Atalhos ativos: <strong>F3</strong> Tabela de Serviços • <strong>F4</strong> Tabela de Peças • <strong>F10</strong> Salvar Orçamento</span>
          </div>
        </div>
        <button type="button" onClick={() => setCriandoVersao(false)} className="btn btn-secondary" style={{ fontSize: '0.8rem' }}>
          Voltar para Lista
        </button>
      </div>

      <form onSubmit={salvarVersaoOrcamento} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* GRUPO 1: SERVIÇOS */}
        <div style={{ background: 'var(--bg-subtle)', border: '1px solid rgba(14, 165, 233, 0.3)', borderRadius: 'var(--radius-sm)', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Wrench size={16} /> 1. Grupo de Serviços / Mão de Obra
            </span>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setPopupBusca('SERVICOS')}
                className="btn btn-primary"
                style={{ padding: '5px 10px', fontSize: '0.74rem' }}
              >
                <Search size={13} /> Tabela de Serviços (F3)
              </button>
              <button
                type="button"
                onClick={() =>
                  setServicosItens((prev) => [...prev, { descricao: '', quantidade: 1, unidadeMedida: 'UN', valorUnitario: 0 }])
                }
                className="btn btn-secondary"
                style={{ padding: '5px 10px', fontSize: '0.74rem' }}
              >
                <Plus size={13} /> Serviço Livre
              </button>
            </div>
          </div>

          {servicosItens.map((it, idx) => (
            <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2.4fr 75px 65px 115px 95px 36px', gap: '8px', alignItems: 'center' }}>
              <input
                type="text"
                value={it.descricao}
                onChange={(e) => {
                  const arr = [...servicosItens];
                  arr[idx].descricao = e.target.value;
                  setServicosItens(arr);
                }}
                placeholder="Descreva o serviço ou aperte F3..."
                className="input-field"
              />
              <input
                type="number"
                min={0.1}
                step="any"
                value={it.quantidade}
                onChange={(e) => {
                  const arr = [...servicosItens];
                  arr[idx].quantidade = Number(e.target.value);
                  setServicosItens(arr);
                }}
                className="input-field"
                title="Quantidade"
              />
              <input
                type="text"
                value={it.unidadeMedida}
                onChange={(e) => {
                  const arr = [...servicosItens];
                  arr[idx].unidadeMedida = e.target.value.toUpperCase();
                  setServicosItens(arr);
                }}
                className="input-field"
                title="Unidade"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                value={it.valorUnitario}
                onChange={(e) => {
                  const arr = [...servicosItens];
                  arr[idx].valorUnitario = Number(e.target.value);
                  setServicosItens(arr);
                }}
                placeholder="R$ Unit."
                className="input-field"
              />
              <div style={{ fontWeight: 700, fontSize: '0.82rem', textAlign: 'right', color: 'var(--primary)' }}>
                {fmtBRL((Number(it.quantidade) || 0) * (Number(it.valorUnitario) || 0))}
              </div>
              <button
                type="button"
                onClick={() => setServicosItens((prev) => prev.filter((_, i) => i !== idx))}
                className="btn btn-secondary"
                style={{ padding: '7px', color: '#ef4444' }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}

          {/* Subtotal + Desconto (R$ ou %) + Total Serviços */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', borderTop: '1px dashed var(--border-subtle)', paddingTop: '10px', marginTop: '4px' }}>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Subtotal Serviços: <strong style={{ color: 'var(--text-main)' }}>{fmtBRL(subtotalServicos)}</strong>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Desconto Serviços:</span>
              <select
                value={descServTipo}
                onChange={(e) => setDescServTipo(e.target.value as 'VALOR' | 'PERCENTUAL')}
                className="input-field"
                style={{ width: '74px', padding: '5px 8px', fontSize: '0.78rem' }}
              >
                <option value="VALOR">R$</option>
                <option value="PERCENTUAL">%</option>
              </select>
              <input
                type="number"
                min={0}
                step="0.01"
                value={descServValor}
                onChange={(e) => setDescServValor(Number(e.target.value))}
                className="input-field"
                style={{ width: '96px', padding: '5px 8px', fontSize: '0.78rem' }}
              />
              <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#10b981', marginLeft: '6px' }}>
                Total Serviços: {fmtBRL(totalServicos)}
              </span>
            </div>
          </div>
        </div>

        {/* GRUPO 2: PEÇAS UTILIZADAS */}
        <div style={{ background: 'var(--bg-subtle)', border: '1px solid rgba(245, 158, 11, 0.32)', borderRadius: 'var(--radius-sm)', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--accent-amber)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Package size={16} /> 2. Grupo de Peças Utilizadas
            </span>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setPopupBusca('PECAS')}
                className="btn btn-primary"
                style={{ padding: '5px 10px', fontSize: '0.74rem', background: '#d97706', borderColor: '#d97706' }}
              >
                <Search size={13} /> Tabela de Peças (F4)
              </button>
              <button
                type="button"
                onClick={() =>
                  setPecasItens((prev) => [...prev, { descricao: '', quantidade: 1, unidadeMedida: 'UN', valorUnitario: 0 }])
                }
                className="btn btn-secondary"
                style={{ padding: '5px 10px', fontSize: '0.74rem' }}
              >
                <Plus size={13} /> Peça Manual
              </button>
            </div>
          </div>

          {pecasItens.length === 0 ? (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', padding: '10px', textAlign: 'center', border: '1px dashed var(--border-subtle)', borderRadius: '6px' }}>
              Nenhuma peça adicionada ainda. Pressione <strong>F4</strong> para escolher do cadastro de peças ou clique em <strong>+ Peça Manual</strong>.
            </div>
          ) : (
            pecasItens.map((it, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2.4fr 75px 65px 115px 95px 36px', gap: '8px', alignItems: 'center' }}>
                <input
                  type="text"
                  value={it.descricao}
                  onChange={(e) => {
                    const arr = [...pecasItens];
                    arr[idx].descricao = e.target.value;
                    setPecasItens(arr);
                  }}
                  placeholder="Descreva a peça ou aperte F4..."
                  className="input-field"
                />
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  value={it.quantidade}
                  onChange={(e) => {
                    const arr = [...pecasItens];
                    arr[idx].quantidade = Number(e.target.value);
                    setPecasItens(arr);
                  }}
                  className="input-field"
                />
                <input
                  type="text"
                  value={it.unidadeMedida}
                  onChange={(e) => {
                    const arr = [...pecasItens];
                    arr[idx].unidadeMedida = e.target.value.toUpperCase();
                    setPecasItens(arr);
                  }}
                  className="input-field"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={it.valorUnitario}
                  onChange={(e) => {
                    const arr = [...pecasItens];
                    arr[idx].valorUnitario = Number(e.target.value);
                    setPecasItens(arr);
                  }}
                  placeholder="R$ Unit."
                  className="input-field"
                />
                <div style={{ fontWeight: 700, fontSize: '0.82rem', textAlign: 'right', color: 'var(--accent-amber)' }}>
                  {fmtBRL((Number(it.quantidade) || 0) * (Number(it.valorUnitario) || 0))}
                </div>
                <button
                  type="button"
                  onClick={() => setPecasItens((prev) => prev.filter((_, i) => i !== idx))}
                  className="btn btn-secondary"
                  style={{ padding: '7px', color: '#ef4444' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}

          {/* Subtotal + Desconto (R$ ou %) + Total Peças */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', borderTop: '1px dashed var(--border-subtle)', paddingTop: '10px', marginTop: '4px' }}>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Subtotal Peças: <strong style={{ color: 'var(--text-main)' }}>{fmtBRL(subtotalPecas)}</strong>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Desconto Peças:</span>
              <select
                value={descPecTipo}
                onChange={(e) => setDescPecTipo(e.target.value as 'VALOR' | 'PERCENTUAL')}
                className="input-field"
                style={{ width: '74px', padding: '5px 8px', fontSize: '0.78rem' }}
              >
                <option value="VALOR">R$</option>
                <option value="PERCENTUAL">%</option>
              </select>
              <input
                type="number"
                min={0}
                step="0.01"
                value={descPecValor}
                onChange={(e) => setDescPecValor(Number(e.target.value))}
                className="input-field"
                style={{ width: '96px', padding: '5px 8px', fontSize: '0.78rem' }}
              />
              <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#10b981', marginLeft: '6px' }}>
                Total Peças: {fmtBRL(totalPecas)}
              </span>
            </div>
          </div>
        </div>

        {/* BLOCO 3: RESUMO GERAL */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '12px',
            padding: '14px 18px',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(14, 165, 233, 0.1)',
            border: '1.5px solid var(--primary)',
          }}
        >
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>TOTAL DE SERVIÇOS</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800 }}>{fmtBRL(totalServicos)}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>TOTAL DE PEÇAS</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800 }}>{fmtBRL(totalPecas)}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>DESCONTOS APLICADOS</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--accent-amber)' }}>-{fmtBRL(economiaTotal)}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--primary)', fontWeight: 700 }}>TOTAL GERAL (SERVIÇOS + PEÇAS)</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#10b981' }}>{fmtBRL(totalGeral)}</div>
          </div>
        </div>

        {/* BLOCO 4: OPÇÕES DE PAGAMENTO & PARCELAS */}
        <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ fontWeight: 800, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CreditCard size={16} color="var(--primary)" /> 3. Opções de Pagamento & Datas de Vencimento
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
            <div>
              <label className="input-label">Forma de Pagamento</label>
              <select value={formaPagamento} onChange={(e) => setFormaPagamento(e.target.value)} className="input-field">
                {Object.entries(FORMAS_PAGAMENTO_LABEL).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="input-label">Parcelamento</label>
              <select value={numeroParcelas} onChange={(e) => setNumeroParcelas(Number(e.target.value))} className="input-field">
                {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                  <option key={n} value={n}>
                    {n}x {n === 1 ? '(À Vista)' : 'Parcelas'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="input-label">1º Vencimento</label>
              <input type="date" value={dataPrimeiroVenc} onChange={(e) => setDataPrimeiroVenc(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="input-label">Validade da Proposta (Dias)</label>
              <input type="number" min={1} value={validadeDias} onChange={(e) => setValidadeDias(Number(e.target.value))} className="input-field" />
            </div>
          </div>

          {parcelasEditaveis.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '8px' }}>
              {parcelasEditaveis.map((p, idx) => (
                <div
                  key={p.numero}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 8px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-card)',
                    fontSize: '0.76rem',
                  }}
                >
                  <strong style={{ minWidth: '24px', color: 'var(--primary)' }}>{p.numero}ª</strong>
                  <input
                    type="date"
                    value={p.dataVencimento}
                    onChange={(e) => {
                      const arr = [...parcelasEditaveis];
                      arr[idx] = { ...arr[idx], dataVencimento: e.target.value };
                      setParcelasEditaveis(arr);
                    }}
                    className="input-field"
                    style={{ padding: '4px 6px', fontSize: '0.72rem', flex: 1 }}
                  />
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={p.valor}
                    onChange={(e) => {
                      const arr = [...parcelasEditaveis];
                      arr[idx] = { ...arr[idx], valor: Number(e.target.value) };
                      setParcelasEditaveis(arr);
                    }}
                    className="input-field"
                    style={{ padding: '4px 6px', fontSize: '0.72rem', width: '82px', fontWeight: 700 }}
                  />
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="input-label">Observações Comerciais / Garantia</label>
            <input
              type="text"
              value={obsComerciais}
              onChange={(e) => setObsComerciais(e.target.value)}
              placeholder="Ex: Garantia de 90 dias sobre mão de obra e peças fornecidas pela oficina."
              className="input-field"
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button type="button" onClick={() => setCriandoVersao(false)} className="btn btn-secondary">
            Cancelar
          </button>
          <button type="submit" disabled={salvandoOrc} className="btn btn-primary" style={{ minWidth: '220px' }}>
            {salvandoOrc ? 'Salvando Orçamento...' : 'Salvar Orçamento (F10)'}
          </button>
        </div>
      </form>

      {/* POPUP RÁPIDO F3 (SERVIÇOS) E F4 (PEÇAS) */}
      {popupBusca && (
        <div
          onClick={() => setPopupBusca(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1500,
            padding: '16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '640px',
              maxHeight: '80vh',
              background: 'var(--bg-surface)',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ fontSize: '1rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                {popupBusca === 'SERVICOS' ? (
                  <>
                    <Wrench size={18} color="var(--primary)" /> Tabela de Serviços (F3)
                  </>
                ) : (
                  <>
                    <Package size={18} color="var(--accent-amber)" /> Cadastro de Peças (F4)
                  </>
                )}
              </h4>
              <button type="button" onClick={() => setPopupBusca(null)} className="btn btn-secondary" style={{ padding: '4px 8px' }}>
                <X size={15} /> ESC
              </button>
            </div>

            <div style={{ position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                ref={inputBuscaPopupRef}
                type="text"
                value={termoBuscaPopup}
                onChange={(e) => setTermoBuscaPopup(e.target.value)}
                placeholder={popupBusca === 'SERVICOS' ? 'Digite o nome ou código do serviço...' : 'Digite o nome, código ou marca da peça...'}
                className="input-field"
                style={{ paddingLeft: '32px' }}
              />
            </div>

            <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '52vh' }}>
              {popupBusca === 'SERVICOS' ? (
                servicosPopupFiltrados.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                    Nenhum serviço encontrado.
                  </div>
                ) : (
                  servicosPopupFiltrados.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => inserirServicoDaTabela(s)}
                      style={{
                        textAlign: 'left',
                        padding: '10px 12px',
                        borderRadius: '6px',
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-subtle)',
                        color: 'inherit',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                      }}
                    >
                      <div>
                        <span style={{ fontFamily: 'monospace', fontSize: '0.74rem', color: 'var(--primary)', fontWeight: 700, marginRight: '8px' }}>
                          {s.codigo}
                        </span>
                        <strong style={{ fontSize: '0.86rem' }}>{s.nome}</strong>
                      </div>
                      <strong style={{ color: '#10b981', whiteSpace: 'nowrap' }}>{fmtBRL(Number(s.valorSugerido))}</strong>
                    </button>
                  ))
                )
              ) : pecasPopupFiltradas.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                  Nenhuma peça cadastrada encontrada. Cadastre peças na aba <strong>Peças (F8)</strong> ou adicione manualmente.
                </div>
              ) : (
                pecasPopupFiltradas.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => inserirPecaDaTabela(p)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-subtle)',
                      color: 'inherit',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <span style={{ fontFamily: 'monospace', fontSize: '0.74rem', color: 'var(--accent-amber)', fontWeight: 700, marginRight: '8px' }}>
                        {p.codigo}
                      </span>
                      <strong style={{ fontSize: '0.86rem' }}>{p.descricao}</strong>
                      {p.marca && <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginLeft: '6px' }}>({p.marca})</span>}
                    </div>
                    <strong style={{ color: '#10b981', whiteSpace: 'nowrap' }}>{fmtBRL(Number(p.precoVenda))}</strong>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
