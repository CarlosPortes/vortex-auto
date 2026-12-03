import React, { useState, useEffect } from 'react';
import {
  X,
  Stethoscope,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  Plus,
  Send,
  UserCheck,
  Trash2,
  AlertCircle,
  Car,
  User,
  Check,
  Wrench,
  Play,
  ShieldCheck,
  DollarSign,
  KeyRound,
  Truck,
  ShieldAlert,
  Camera,
  Upload,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Printer,
  ZoomIn,
  MessageCircle,
} from 'lucide-react';
import {
  Atendimento,
  Diagnostico,
  VersaoOrcamento,
  OrdemServico,
  InspecaoQualidade,
  Cobranca,
  EntregaVeiculo,
  ServicoTerceiro,
  GarantiaAtendimento,
  FotoEtapaOS,
  ServicoCatalogo,
} from '../types';
import { apiRequest } from '../api';
import { ModalCalculadoraMaquininha } from './ModalCalculadoraMaquininha';

const ETAPAS_ATENDIMENTO = [
  { id: 'CONFIRMADO', label: '1. Recepção / Entrada' },
  { id: 'EM_DIAGNOSTICO', label: '2. Diagnóstico Técnico' },
  { id: 'ORCAMENTO_PENDENTE', label: '3. Orçamento Pendente' },
  { id: 'AGUARDANDO_APROVACAO', label: '4. Aguardando Aprovação' },
  { id: 'EM_EXECUCAO', label: '5. Execução / Serviços' },
  { id: 'AGUARDANDO_INSPECAO', label: '6. Inspeção de Qualidade' },
  { id: 'PRONTO_PARA_ENTREGA', label: '7. Pronto p/ Retirada' },
  { id: 'ENTREGUE', label: '8. Entregue / Concluído' },
];

const ETAPAS_FOTO = [
  { id: 'RECEPCAO', label: 'Recepção / Vistoria Entrada' },
  { id: 'DIAGNOSTICO', label: 'Diagnóstico Técnico' },
  { id: 'ANTES', label: 'Antes do Reparo' },
  { id: 'DURANTE', label: 'Durante Execução' },
  { id: 'DEPOIS', label: 'Depois do Reparo' },
  { id: 'INSPECAO', label: 'Inspeção Final' },
  { id: 'ENTREGA', label: 'Entrega ao Cliente' },
];

function etapaFotoPadraoPorStatus(status: string): string {
  switch (status) {
    case 'CONFIRMADO':
      return 'RECEPCAO';
    case 'EM_DIAGNOSTICO':
    case 'ORCAMENTO_PENDENTE':
    case 'AGUARDANDO_APROVACAO':
      return 'DIAGNOSTICO';
    case 'EM_EXECUCAO':
      return 'DURANTE';
    case 'AGUARDANDO_INSPECAO':
      return 'INSPECAO';
    case 'PRONTO_PARA_ENTREGA':
    case 'ENTREGUE':
      return 'ENTREGA';
    default:
      return 'RECEPCAO';
  }
}

async function comprimirImagemDataUrl(file: File, maxDim = 1400, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result || ''));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

interface AtendimentoDetalhesModalProps {
  atendimento: Atendimento;
  onClose: () => void;
  onUpdated: () => void;
  initialSubAba?:
    | 'FOTOS'
    | 'DIAGNOSTICO'
    | 'ORCAMENTOS'
    | 'APROVACAO'
    | 'ORDEM_SERVICO'
    | 'INSPECAO'
    | 'FINANCEIRO_ENTREGA'
    | 'COMPLEMENTOS_GARANTIA';
}

export const AtendimentoDetalhesModal: React.FC<AtendimentoDetalhesModalProps> = ({
  atendimento,
  onClose,
  onUpdated,
  initialSubAba = 'DIAGNOSTICO',
}) => {
  const [subAba, setSubAba] = useState<
    | 'FOTOS'
    | 'DIAGNOSTICO'
    | 'ORCAMENTOS'
    | 'APROVACAO'
    | 'ORDEM_SERVICO'
    | 'INSPECAO'
    | 'FINANCEIRO_ENTREGA'
    | 'COMPLEMENTOS_GARANTIA'
  >(initialSubAba);
  const [statusAtual, setStatusAtual] = useState<string>(atendimento.status);
  const [alterandoStatus, setAlterandoStatus] = useState(false);

  // Fotos unificadas de todo o processo
  const [fotosAtendimento, setFotosAtendimento] = useState<FotoEtapaOS[]>([]);
  const [etapaFoto, setEtapaFoto] = useState<string>(etapaFotoPadraoPorStatus(atendimento.status));
  const [descricaoFoto, setDescricaoFoto] = useState('');
  const [filtroEtapaFoto, setFiltroEtapaFoto] = useState<string>('TODAS');
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [fotoZoom, setFotoZoom] = useState<FotoEtapaOS | null>(null);

  const [osVinculada, setOsVinculada] = useState<OrdemServico | null>(null);
  const [planejandoOS, setPlanejandoOS] = useState(false);

  // Estados ENT-005: Inspeção, Cobrança e Entrega
  const [inspecoes, setInspecoes] = useState<InspecaoQualidade[]>([]);
  const [cobranca, setCobranca] = useState<Cobranca | null>(null);
  const [entrega, setEntrega] = useState<EntregaVeiculo | null>(null);

  // Form Inspeção
  const [inspResultado, setInspResultado] = useState<'APROVADO_TOTAL' | 'APROVADO_COM_RESSALVA' | 'REPROVADO'>('APROVADO_TOTAL');
  const [inspConstatacoes, setInspConstatacoes] = useState('');
  const [inspKmTeste, setInspKmTeste] = useState<number>(atendimento.medicao?.quilometragem || 0);
  const [salvandoInsp, setSalvandoInsp] = useState(false);

  // Form Cobrança & Recebimento
  const [cobNumParcelas, setCobNumParcelas] = useState(1);
  const [cobValorManual, setCobValorManual] = useState<string>('');
  const [cobDesconto, setCobDesconto] = useState<string>('');
  const [gerandoCob, setGerandoCob] = useState(false);
  const [cancelandoCob, setCancelandoCob] = useState(false);
  const [recValor, setRecValor] = useState(0);
  const [recMeio, setRecMeio] = useState('PIX');
  const [recDetalhes, setRecDetalhes] = useState('');
  const [salvandoRec, setSalvandoRec] = useState(false);
  const [modalCalculadora, setModalCalculadora] = useState(false);

  // Form Entrega
  const [entCondicao, setEntCondicao] = useState('APROVADO_TOTAL');
  const [entRecebedor, setEntRecebedor] = useState(atendimento.cliente.nomeRazao);
  const [entDoc, setEntDoc] = useState(atendimento.cliente.cpfCnpj || '');
  const [entKmSaida, setEntKmSaida] = useState<number>(atendimento.medicao?.quilometragem || 0);
  const [entObs, setEntObs] = useState('');
  const [entMotivoDebito, setEntMotivoDebito] = useState('');
  const [salvandoEnt, setSalvandoEnt] = useState(false);

  // Estados ENT-006: Serviços de Terceiros e Garantias
  const [servicosTerceiros, setServicosTerceiros] = useState<ServicoTerceiro[]>([]);
  const [garantiasOrigem, setGarantiasOrigem] = useState<GarantiaAtendimento[]>([]);

  // Form Terceirização (HU-025)
  const [tercFornecedor, setTercFornecedor] = useState('');
  const [tercDescricao, setTercDescricao] = useState('');
  const [tercCusto, setTercCusto] = useState<number>(0);
  const [tercCobrado, setTercCobrado] = useState<number>(0);
  const [tercDataRetorno, setTercDataRetorno] = useState('');
  const [tercObs, setTercObs] = useState('');
  const [salvandoTerc, setSalvandoTerc] = useState(false);

  // Form Garantia (HU-023)
  const [garReclamacao, setGarReclamacao] = useState('');
  const [garParecer, setGarParecer] = useState('');
  const [garDecisao, setGarDecisao] = useState<'COBERTA_TOTAL' | 'COBERTA_PARCIAL' | 'RECUSADA'>('COBERTA_TOTAL');
  const [garJustificativa, setGarJustificativa] = useState('');
  const [garItensStr, setGarItensStr] = useState('');
  const [salvandoGar, setSalvandoGar] = useState(false);

  // Estado Diagnóstico
  const [diagnosticos, setDiagnosticos] = useState<Diagnostico[]>([]);
  const [relatoTecnico, setRelatoTecnico] = useState('');
  const [constatacoes, setConstatacoes] = useState('');
  const [conclusao, setConclusao] = useState('PROCEDE_REPARO');
  const [procedimentoRecomendado, setProcedimentoRecomendado] = useState('');
  const [salvandoDiag, setSalvandoDiag] = useState(false);

  // Estado Orçamentos
  const [versoes, setVersoes] = useState<VersaoOrcamento[]>([]);
  const [versaoSelecionada, setVersaoSelecionada] = useState<VersaoOrcamento | null>(null);
  const [catalogoServicos, setCatalogoServicos] = useState<ServicoCatalogo[]>([]);

  const isObjetoBancada = atendimento.veiculo.placa.startsWith('SRV');

  // Form Novo Orçamento
  const [criandoVersao, setCriandoVersao] = useState(false);
  const [itensNovoOrcamento, setItensNovoOrcamento] = useState<
    Array<{ tipo: 'PECA' | 'SERVICO'; descricao: string; quantidade: number; unidadeMedida: string; valorUnitario: number; valorDesconto: number }>
  >([
    {
      tipo: 'SERVICO',
      descricao: atendimento.queixaPrincipal || 'Mão de Obra / Serviço Técnico',
      quantidade: 1,
      unidadeMedida: 'UN',
      valorUnitario: 0,
      valorDesconto: 0,
    },
  ]);
  const [validadeDias, setValidadeDias] = useState(10);
  const [obsComerciais, setObsComerciais] = useState('');
  const [salvandoOrc, setSalvandoOrc] = useState(false);

  // Decisão Comercial
  const [decisoesItens, setDecisoesItens] = useState<Record<string, 'APROVADO' | 'RECUSADO'>>({});
  const [canalAprovacao, setCanalAprovacao] = useState<'WHATSAPP' | 'PRESENCIAL' | 'TELEFONE' | 'EMAIL'>('WHATSAPP');
  const [autorizadorNome, setAutorizadorNome] = useState(atendimento.cliente.nomeRazao);
  const [evidenciaTexto, setEvidenciaTexto] = useState('Cliente confirmou orçamento completo via WhatsApp.');
  const [salvandoDecisao, setSalvandoDecisao] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [sucessoMsg, setSucessoMsg] = useState('');

  const carregarDadosComerciais = async () => {
    setErrorMsg('');
    const [resDiag, resOrc, resOS, resInsp, resCob, resEnt, resDetalhe, resFotos, resCat] = await Promise.all([
      apiRequest<Diagnostico[]>(`/atendimentos/${atendimento.id}/diagnostico`),
      apiRequest<VersaoOrcamento[]>(`/atendimentos/${atendimento.id}/orcamentos`),
      apiRequest<OrdemServico>(`/os/atendimento/${atendimento.id}`),
      apiRequest<InspecaoQualidade[]>(`/atendimentos/${atendimento.id}/inspecoes`),
      apiRequest<Cobranca>(`/atendimentos/${atendimento.id}/cobranca`),
      apiRequest<EntregaVeiculo>(`/atendimentos/${atendimento.id}/entrega`),
      apiRequest<any>(`/atendimentos/${atendimento.id}`),
      apiRequest<FotoEtapaOS[]>(`/atendimentos/${atendimento.id}/fotos`),
      apiRequest<ServicoCatalogo[]>('/os/catalogo-servicos'),
    ]);

    if (resDiag.sucesso && resDiag.dados) {
      setDiagnosticos(resDiag.dados);
    }
    if (resOrc.sucesso && resOrc.dados) {
      setVersoes(resOrc.dados);
      if (resOrc.dados.length > 0) {
        setVersaoSelecionada(resOrc.dados[0]);
        // Inicializar decisões padrão como APROVADO
        const inicial: Record<string, 'APROVADO' | 'RECUSADO'> = {};
        resOrc.dados[0].itens.forEach((it) => {
          inicial[it.id] = 'APROVADO';
        });
        setDecisoesItens(inicial);
      }
    }
    if (resOS.sucesso && resOS.dados) {
      setOsVinculada(resOS.dados);
    } else {
      setOsVinculada(null);
    }
    if (resInsp.sucesso && resInsp.dados) {
      setInspecoes(resInsp.dados);
    }
    if (resCob.sucesso && resCob.dados) {
      setCobranca(resCob.dados);
      setRecValor(resCob.dados.saldoDevedor > 0 ? resCob.dados.saldoDevedor : 0);
    } else {
      setCobranca(null);
    }
    if (resEnt.sucesso && resEnt.dados) {
      setEntrega(resEnt.dados);
    } else {
      setEntrega(null);
    }
    if (resDetalhe.sucesso && resDetalhe.dados) {
      if (resDetalhe.dados.status) {
        setStatusAtual(resDetalhe.dados.status);
        setEtapaFoto(etapaFotoPadraoPorStatus(resDetalhe.dados.status));
      }
      if (resDetalhe.dados.servicosTerceiros) {
        setServicosTerceiros(resDetalhe.dados.servicosTerceiros);
      }
      if (resDetalhe.dados.garantiasOrigem) {
        setGarantiasOrigem(resDetalhe.dados.garantiasOrigem);
      }
    }
    if (resFotos.sucesso && resFotos.dados) {
      setFotosAtendimento(resFotos.dados);
    }
    if (resCat.sucesso && Array.isArray(resCat.dados)) {
      setCatalogoServicos(resCat.dados);
    }
  };

  const handleAlterarEtapa = async (novoStatus: string) => {
    if (!novoStatus || novoStatus === statusAtual) return;
    setAlterandoStatus(true);
    setErrorMsg('');
    setSucessoMsg('');

    const res = await apiRequest(`/atendimentos/${atendimento.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ novoStatus }),
    });

    setAlterandoStatus(false);
    if (res.sucesso) {
      setStatusAtual(novoStatus);
      setEtapaFoto(etapaFotoPadraoPorStatus(novoStatus));
      const labelEtapa = ETAPAS_ATENDIMENTO.find((e) => e.id === novoStatus)?.label || novoStatus;
      setSucessoMsg(`Etapa atualizada para "${labelEtapa}".`);
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Não foi possível alterar a etapa do atendimento.');
    }
  };

  const handleUploadFotosProcesso = async (
    e: React.ChangeEvent<HTMLInputElement>,
    etapaOverride?: string
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const etapaAlvo = etapaOverride || etapaFoto;
    setEnviandoFoto(true);
    setErrorMsg('');
    setSucessoMsg('');

    let enviadas = 0;
    for (const file of Array.from(files)) {
      try {
        const dataUrl = await comprimirImagemDataUrl(file);
        const res = await apiRequest(`/atendimentos/${atendimento.id}/fotos`, {
          method: 'POST',
          body: JSON.stringify({
            etapa: etapaAlvo,
            legenda: descricaoFoto.trim() || file.name.replace(/\.[^/.]+$/, ''),
            url: dataUrl,
          }),
        });
        if (res.sucesso) {
          enviadas++;
        } else {
          setErrorMsg(res.mensagem || `Erro ao enviar foto ${file.name}.`);
        }
      } catch {
        setErrorMsg(`Falha ao processar a imagem ${file.name}.`);
      }
    }

    e.target.value = '';
    setEnviandoFoto(false);
    if (enviadas > 0) {
      setDescricaoFoto('');
      setSucessoMsg(`${enviadas} foto(s) anexada(s) na etapa ${etapaAlvo}!`);
      carregarDadosComerciais();
      onUpdated();
    }
  };

  const handleEnviarOrcamentoWhatsApp = async (v: VersaoOrcamento) => {
    const fmt = (val: number) =>
      new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

    const telLimpo = (atendimento.cliente.telefone || '').replace(/\D/g, '');
    const foneWhats = telLimpo.length >= 10 && !telLimpo.startsWith('55') ? `55${telLimpo}` : telLimpo;

    const alvoTexto = isObjetoBancada
      ? `*Objeto / Item:* ${atendimento.veiculo.modelo} (${atendimento.veiculo.placa})`
      : `*Veículo:* ${atendimento.veiculo.marca} ${atendimento.veiculo.modelo} — Placa *${atendimento.veiculo.placa}*`;

    const linhasItens = v.itens
      .map(
        (it, idx) =>
          `${idx + 1}. [${it.tipo === 'SERVICO' ? 'Serviço' : 'Peça'}] ${it.descricao} (${Number(it.quantidade)} ${it.unidadeMedida}) — *${fmt(Number(it.valorTotal))}*`
      )
      .join('\n');

    const msg = [
      `Olá, *${atendimento.cliente.nomeRazao}*! Segue o orçamento referente ao seu atendimento *${atendimento.codigoFormatado}* (Proposta v${v.numeroVersao}):`,
      '',
      alvoTexto,
      `*Solicitação:* ${atendimento.queixaPrincipal}`,
      '',
      '*Itens do Orçamento:*',
      linhasItens,
      '',
      `*Valor Total:* ${fmt(Number(v.valorTotalFinal))}`,
      v.validadeDias ? `*Validade:* ${v.validadeDias} dia(s)` : '',
      v.observacoesComerciais ? `*Condições:* ${v.observacoesComerciais}` : '',
      '',
      'Por favor, responda esta mensagem confirmando a *APROVAÇÃO* (total ou dos itens desejados) para iniciarmos a execução!',
    ]
      .filter(Boolean)
      .join('\n');

    const urlWhats = foneWhats
      ? `https://wa.me/${foneWhats}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;

    window.open(urlWhats, '_blank', 'noopener,noreferrer');

    // Se ainda for rascunho, marca automaticamente como APRESENTADO (Aguardando Aprovação)
    if (v.status === 'RASCUNHO') {
      await handleApresentarProposta(v.id);
    } else {
      setSucessoMsg('WhatsApp aberto com o orçamento formatado para envio ao cliente!');
    }
  };

  const handleExcluirFoto = async (fotoId: string) => {
    setErrorMsg('');
    const res = await apiRequest(`/atendimentos/${atendimento.id}/fotos/${fotoId}`, {
      method: 'DELETE',
    });
    if (res.sucesso) {
      setSucessoMsg('Foto removida com sucesso.');
      setFotosAtendimento((prev) => prev.filter((f) => f.id !== fotoId));
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Não foi possível remover a foto.');
    }
  };

  const handleImprimirRecibo = () => {
    if (!cobranca) return;
    const fmt = (v: number) =>
      new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
    const pagamentosHtml = (cobranca.recebimentos || [])
      .map(
        (r) => `
          <tr>
            <td style="padding:6px;border-bottom:1px solid #ddd">${r.codigoFormatado}</td>
            <td style="padding:6px;border-bottom:1px solid #ddd">${new Date(r.dataHoraRecebimento).toLocaleString('pt-BR')}</td>
            <td style="padding:6px;border-bottom:1px solid #ddd">${r.meioPagamento.replace(/_/g, ' ')}</td>
            <td style="padding:6px;border-bottom:1px solid #ddd;text-align:right;font-weight:700">${fmt(r.valor)}</td>
          </tr>`
      )
      .join('');

    const html = `<!doctype html>
      <html lang="pt-BR">
      <head>
        <meta charset="utf-8" />
        <title>Recibo ${cobranca.codigoFormatado}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #111; padding: 28px; max-width: 720px; margin: 0 auto; }
          h1 { margin: 0 0 4px 0; font-size: 20px; }
          .muted { color: #555; font-size: 13px; }
          .box { border: 1px solid #d1d5db; border-radius: 8px; padding: 14px; margin: 16px 0; }
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          th { text-align: left; background: #f3f4f6; padding: 8px 6px; border-bottom: 1px solid #d1d5db; }
          .totais { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 10px; }
          .totais div { background: #f9fafb; padding: 10px; border-radius: 6px; border: 1px solid #e5e7eb; }
          @media print { .no-print { display: none; } }
        </style>
      </head>
      <body>
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #111;padding-bottom:12px;">
          <div>
            <h1>RECIBO / COMPROVANTE DE FECHAMENTO</h1>
            <div class="muted">Cobrança ${cobranca.codigoFormatado} • Atendimento ${atendimento.codigoFormatado}</div>
          </div>
          <div class="muted" style="text-align:right">Emissão: ${new Date().toLocaleString('pt-BR')}</div>
        </div>
        <div class="box">
          <strong>Cliente:</strong> ${atendimento.cliente.nomeRazao} (${atendimento.cliente.cpfCnpj || atendimento.cliente.telefone})<br/>
          <strong>Veículo:</strong> ${atendimento.veiculo.marca} ${atendimento.veiculo.modelo} — Placa <strong>${atendimento.veiculo.placa}</strong><br/>
          <strong>Serviço / Queixa:</strong> ${atendimento.queixaPrincipal}
        </div>
        <div class="totais">
          <div><div class="muted">Valor Bruto</div><strong>${fmt(cobranca.valorTotal)}</strong></div>
          <div><div class="muted">Desconto</div><strong>${fmt(cobranca.valorDesconto)}</strong></div>
          <div><div class="muted">Total Líquido</div><strong>${fmt(cobranca.valorLiquido)}</strong></div>
          <div><div class="muted">Recebido</div><strong style="color:#047857">${fmt(cobranca.valorRecebido)}</strong></div>
        </div>
        ${
          pagamentosHtml
            ? `<h3 style="margin-top:20px;font-size:14px;">Pagamentos Registrados</h3>
               <table>
                 <thead><tr><th>Recibo</th><th>Data/Hora</th><th>Meio</th><th style="text-align:right">Valor</th></tr></thead>
                 <tbody>${pagamentosHtml}</tbody>
               </table>`
            : ''
        }
        <p class="muted" style="margin-top:28px;">Status financeiro: <strong>${cobranca.status.replace(/_/g, ' ')}</strong> • Saldo em aberto: <strong>${fmt(cobranca.saldoDevedor)}</strong></p>
        <div style="margin-top:44px;display:flex;justify-content:space-between;gap:24px;">
          <div style="flex:1;border-top:1px solid #333;padding-top:6px;text-align:center;font-size:12px;">Assinatura da Oficina</div>
          <div style="flex:1;border-top:1px solid #333;padding-top:6px;text-align:center;font-size:12px;">Assinatura do Cliente / Recebedor</div>
        </div>
        <div class="no-print" style="margin-top:24px;text-align:right;">
          <button onclick="window.print()" style="padding:10px 18px;font-weight:700;cursor:pointer;">Imprimir / Salvar PDF</button>
        </div>
      </body>
      </html>`;
    const win = window.open('', '_blank', 'width=820,height=720');
    if (win) {
      win.document.write(html);
      win.document.close();
    }
  };

  const handleCadastrarServicoTerceiro = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoTerc(true);
    setErrorMsg('');

    const res = await apiRequest(`/atendimentos/${atendimento.id}/servicos-terceiros`, {
      method: 'POST',
      body: JSON.stringify({
        atendimentoId: atendimento.id,
        fornecedorNome: tercFornecedor,
        descricaoServico: tercDescricao,
        valorCusto: Number(tercCusto),
        valorCobradoCliente: Number(tercCobrado),
        dataRetornoPrevista: tercDataRetorno ? tercDataRetorno : undefined,
        observacoes: tercObs || undefined,
      }),
    });

    setSalvandoTerc(false);
    if (res.sucesso) {
      setSucessoMsg('Serviço de terceiro registrado com sucesso!');
      setTercFornecedor('');
      setTercDescricao('');
      setTercCusto(0);
      setTercCobrado(0);
      setTercDataRetorno('');
      setTercObs('');
      carregarDadosComerciais();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao registrar serviço de terceiro.');
    }
  };

  const handleRegistrarGarantia = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoGar(true);
    setErrorMsg('');

    const itensCobertos = garItensStr
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const res = await apiRequest<any>(`/atendimentos/${atendimento.id}/garantia`, {
      method: 'POST',
      body: JSON.stringify({
        atendimentoOrigemId: atendimento.id,
        reclamacaoCliente: garReclamacao,
        parecerTecnico: garParecer,
        decisao: garDecisao,
        justificativaDecisao: garJustificativa,
        itensCobertos,
      }),
    });

    setSalvandoGar(false);
    if (res.sucesso) {
      setSucessoMsg(res.mensagem || 'Garantia registrada com sucesso!');
      setGarReclamacao('');
      setGarParecer('');
      setGarJustificativa('');
      setGarItensStr('');
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao registrar garantia.');
    }
  };

  useEffect(() => {
    carregarDadosComerciais();
  }, [atendimento.id]);

  // Handlers ENT-005
  const handleRegistrarInspecao = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoInsp(true);
    setErrorMsg('');
    setSucessoMsg('');

    const res = await apiRequest(`/atendimentos/${atendimento.id}/inspecoes`, {
      method: 'POST',
      body: JSON.stringify({
        atendimentoId: atendimento.id,
        resultado: inspResultado,
        constatacoes: inspConstatacoes,
        itensInspecionados: ['Sistema de Freios', 'Teste de Rodagem', 'Verificação de Apertos', 'Fluidos e Vazamentos'],
        quilometragemTeste: Number(inspKmTeste),
      }),
    });

    setSalvandoInsp(false);
    if (res.sucesso) {
      setSucessoMsg(res.mensagem || 'Inspeção de qualidade registrada com sucesso!');
      setInspConstatacoes('');
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao registrar inspeção.');
    }
  };

  const handleGerarCobranca = async () => {
    setGerandoCob(true);
    setErrorMsg('');
    setSucessoMsg('');

    const payload: Record<string, any> = {
      atendimentoId: atendimento.id,
      numeroParcelas: Number(cobNumParcelas),
      primeiroVencimentoDias: 0,
      observacoes: `Faturado diretamente no encerramento do atendimento ${atendimento.codigoFormatado}.`,
    };
    const valorManualNum = Number(cobValorManual);
    if (cobValorManual.trim() !== '' && valorManualNum > 0) {
      payload.valorManual = valorManualNum;
    }
    const descontoNum = Number(cobDesconto);
    if (cobDesconto.trim() !== '' && descontoNum > 0) {
      payload.valorDesconto = descontoNum;
    }

    const res = await apiRequest(`/atendimentos/${atendimento.id}/cobranca`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    setGerandoCob(false);
    if (res.sucesso) {
      setCobValorManual('');
      setCobDesconto('');
      setSucessoMsg(res.mensagem || 'Cobrança gerada com sucesso!');
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao emitir cobrança.');
    }
  };

  const handleCancelarCobranca = async () => {
    if (!cobranca) return;
    setCancelandoCob(true);
    setErrorMsg('');
    setSucessoMsg('');

    const res = await apiRequest(`/cobrancas/${cobranca.id}`, {
      method: 'DELETE',
    });

    setCancelandoCob(false);
    if (res.sucesso) {
      setCobranca(null);
      setSucessoMsg('Cobrança cancelada. Você pode emitir uma nova cobrança com os valores corrigidos.');
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Não foi possível cancelar a cobrança.');
    }
  };

  const handleRegistrarRecebimentoNoModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cobranca) return;
    if (Number(recValor) <= 0) {
      setErrorMsg('Informe um valor maior que zero para o recebimento.');
      return;
    }
    setSalvandoRec(true);
    setErrorMsg('');
    setSucessoMsg('');

    const res = await apiRequest(`/cobrancas/${cobranca.id}/recebimentos`, {
      method: 'POST',
      body: JSON.stringify({
        valor: Number(recValor),
        meioPagamento: recMeio,
        detalhes: recDetalhes.trim() || `Recebimento presencial no fechamento do atendimento`,
      }),
    });

    setSalvandoRec(false);
    if (res.sucesso) {
      setRecDetalhes('');
      setSucessoMsg(res.mensagem || 'Pagamento registrado com sucesso!');
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao registrar pagamento.');
    }
  };

  const handleRegistrarEntrega = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoEnt(true);
    setErrorMsg('');
    setSucessoMsg('');

    const res = await apiRequest(`/atendimentos/${atendimento.id}/entrega`, {
      method: 'POST',
      body: JSON.stringify({
        atendimentoId: atendimento.id,
        condicaoDevolucao: entCondicao,
        nomeRecebedor: entRecebedor,
        documentoRecebedor: entDoc,
        quilometragemSaida: Number(entKmSaida),
        observacoes: entObs,
        motivoLiberacaoComDebito: entMotivoDebito,
      }),
    });

    setSalvandoEnt(false);
    if (res.sucesso) {
      setSucessoMsg(res.mensagem || 'Veículo entregue e atendimento concluído com sucesso!');
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao registrar entrega.');
    }
  };

  // Planejar OS automática a partir dos itens do orçamento
  const handlePlanejarOSAutomatico = async () => {
    setPlanejandoOS(true);
    setErrorMsg('');
    setSucessoMsg('');

    // Extrair atividades dos itens aprovados do orçamento
    let atividades: Array<{ descricao: string; itemOrcamentoId?: string; tempoEstimadoMinutos: number }> = [];

    if (versaoSelecionada && versaoSelecionada.itens.length > 0) {
      atividades = versaoSelecionada.itens
        .filter((it) => it.decisao === 'APROVADO' || it.decisao === 'PENDENTE')
        .map((it) => ({
          descricao: `${it.tipo === 'SERVICO' ? 'Execução' : 'Instalação'}: ${it.descricao}`,
          itemOrcamentoId: it.id,
          tempoEstimadoMinutos: it.tipo === 'SERVICO' ? 60 : 30,
        }));
    }

    if (atividades.length === 0) {
      atividades = [
        { descricao: `Revisão e reparo técnico: ${atendimento.queixaPrincipal}`, tempoEstimadoMinutos: 90 },
      ];
    }

    const res = await apiRequest('/os/planejar', {
      method: 'POST',
      body: JSON.stringify({
        atendimentoId: atendimento.id,
        observacoesTecnicas: `Planejada a partir do atendimento ${atendimento.codigoFormatado}.`,
        atividades,
      }),
    });

    setPlanejandoOS(false);
    if (res.sucesso) {
      setSucessoMsg(res.mensagem || 'Ordem de Serviço criada com sucesso!');
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao planejar Ordem de Serviço.');
    }
  };

  const handleApontarAtividadeNoModal = async (atividadeId: string, novoStatus: 'EM_EXECUCAO' | 'CONCLUIDA') => {
    const res = await apiRequest(`/os/atividades/${atividadeId}/apontar`, {
      method: 'PATCH',
      body: JSON.stringify({ novoStatus }),
    });

    if (res.sucesso) {
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Erro ao apontar atividade.');
    }
  };

  const handleConcluirOSNoModal = async (osId: string) => {
    const res = await apiRequest(`/os/${osId}/concluir`, { method: 'PATCH' });
    if (res.sucesso) {
      setSucessoMsg(res.mensagem || 'Ordem de serviço concluída com sucesso!');
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao concluir OS.');
    }
  };

  // Salvar Diagnóstico
  const handleSalvarDiagnostico = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoDiag(true);
    setErrorMsg('');
    setSucessoMsg('');

    const res = await apiRequest(`/atendimentos/${atendimento.id}/diagnostico`, {
      method: 'POST',
      body: JSON.stringify({
        relatoTecnico,
        constatacoes,
        conclusao,
        procedimentoRecomendado,
      }),
    });

    setSalvandoDiag(false);
    if (res.sucesso) {
      setSucessoMsg('Diagnóstico técnico registrado com sucesso!');
      setRelatoTecnico('');
      setConstatacoes('');
      setProcedimentoRecomendado('');
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao salvar diagnóstico');
    }
  };

  // Manipular Itens Novo Orçamento
  const handleAddItem = () => {
    setItensNovoOrcamento([
      ...itensNovoOrcamento,
      { tipo: 'PECA', descricao: '', quantidade: 1, unidadeMedida: 'UN', valorUnitario: 0, valorDesconto: 0 },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    setItensNovoOrcamento(itensNovoOrcamento.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, campo: string, valor: any) => {
    const novos = [...itensNovoOrcamento];
    (novos[index] as any)[campo] = valor;
    setItensNovoOrcamento(novos);
  };

  // Salvar Nova Versão de Orçamento
  const handleSalvarVersaoOrcamento = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoOrc(true);
    setErrorMsg('');
    setSucessoMsg('');

    const res = await apiRequest(`/atendimentos/${atendimento.id}/orcamentos`, {
      method: 'POST',
      body: JSON.stringify({
        validadeDias: Number(validadeDias),
        observacoesComerciais: obsComerciais,
        itens: itensNovoOrcamento.map((it) => ({
          ...it,
          quantidade: Number(it.quantidade),
          valorUnitario: Number(it.valorUnitario),
          valorDesconto: Number(it.valorDesconto),
        })),
      }),
    });

    setSalvandoOrc(false);
    if (res.sucesso) {
      setCriandoVersao(false);
      setSucessoMsg('Nova versão de orçamento criada com sucesso!');
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao criar orçamento');
    }
  };

  // Apresentar Proposta ao Cliente
  const handleApresentarProposta = async (versaoId: string) => {
    setErrorMsg('');
    const res = await apiRequest(`/orcamentos/versoes/${versaoId}/apresentar`, {
      method: 'POST',
    });

    if (res.sucesso) {
      setSucessoMsg('Orçamento apresentado! Status avançado para Aguardando Aprovação.');
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao apresentar proposta');
    }
  };

  // Registrar Decisão Comercial por Item
  const handleConfirmarDecisao = async (versaoId: string) => {
    setSalvandoDecisao(true);
    setErrorMsg('');

    const decisoesFormatadas = Object.entries(decisoesItens).map(([itemId, decisao]) => ({
      itemId,
      decisao,
    }));

    const res = await apiRequest(`/orcamentos/versoes/${versaoId}/decisao`, {
      method: 'POST',
      body: JSON.stringify({
        canal: canalAprovacao,
        autorizadorNome,
        evidenciaTexto,
        decisoesItens: decisoesFormatadas,
      }),
    });

    setSalvandoDecisao(false);
    if (res.sucesso) {
      setSucessoMsg('Decisão comercial registrada com sucesso! Veículo liberado para execução mecânica.');
      carregarDadosComerciais();
      onUpdated();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao registrar decisão comercial');
    }
  };

  const idxEtapaAtual = ETAPAS_ATENDIMENTO.findIndex((e) => e.id === statusAtual);
  const etapaAnterior = idxEtapaAtual > 0 ? ETAPAS_ATENDIMENTO[idxEtapaAtual - 1] : null;
  const proximaEtapa =
    idxEtapaAtual >= 0 && idxEtapaAtual < ETAPAS_ATENDIMENTO.length - 1
      ? ETAPAS_ATENDIMENTO[idxEtapaAtual + 1]
      : null;

  const fotosFiltradas =
    filtroEtapaFoto === 'TODAS'
      ? fotosAtendimento
      : fotosAtendimento.filter((f) => f.etapa === filtroEtapaFoto);

  const valorOrcamentoAprovado = (() => {
    for (const v of versoes) {
      const aprovados = v.itens.filter((it) => it.decisao === 'APROVADO');
      if (aprovados.length > 0) {
        return aprovados.reduce((acc, it) => acc + Number(it.valorTotal), 0);
      }
    }
    return versoes.length > 0 ? Number(versoes[0].valorTotalFinal || 0) : 0;
  })();

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.8)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px',
    }}>
      <div className="glass-panel" style={{
        width: '100%',
        maxWidth: '980px',
        maxHeight: '92vh',
        overflowY: 'auto',
        background: 'var(--bg-surface)',
        padding: '28px',
        borderRadius: 'var(--radius-lg)',
      }}>
        {/* Header com dados do Atendimento */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '16px', marginBottom: '16px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--primary)', fontFamily: 'var(--font-heading)' }}>
                {atendimento.codigoFormatado}
              </span>
              <span className="badge badge-blue">
                {ETAPAS_ATENDIMENTO.find((e) => e.id === statusAtual)?.label || statusAtual}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '16px', fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '4px', flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                {isObjetoBancada ? (
                  <>
                    <Wrench size={15} color="#f59e0b" /> Objeto / Item: <strong>{atendimento.veiculo.modelo}</strong> ({atendimento.veiculo.placa})
                  </>
                ) : (
                  <>
                    <Car size={15} color="var(--primary)" /> {atendimento.veiculo.marca} {atendimento.veiculo.modelo} ({atendimento.veiculo.placa})
                  </>
                )}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <User size={15} /> {atendimento.cliente.nomeRazao}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setSubAba('FOTOS')}
              className={`btn ${subAba === 'FOTOS' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.78rem', padding: '7px 12px' }}
              title="Anexar ou visualizar fotos de qualquer etapa"
            >
              <Camera size={15} /> Fotos ({fotosAtendimento.length})
            </button>
            <button onClick={onClose} className="btn btn-secondary" style={{ padding: '6px', borderRadius: '50%' }}>
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Barra de Controle de Etapa (Permite Retornar para Etapa Anterior ou Avançar) */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          padding: '10px 14px',
          marginBottom: '16px',
          borderRadius: 'var(--radius-sm)',
          background: 'rgba(14, 165, 233, 0.06)',
          border: '1px solid var(--border-subtle)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {etapaAnterior && (
              <button
                type="button"
                disabled={alterandoStatus}
                onClick={() => handleAlterarEtapa(etapaAnterior.id)}
                className="btn btn-secondary"
                style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                title={`Retornar para ${etapaAnterior.label}`}
              >
                <ArrowLeft size={14} /> Voltar p/ {etapaAnterior.label.replace(/^\d+\.\s*/, '')}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Etapa atual:</span>
            <select
              value={statusAtual}
              disabled={alterandoStatus}
              onChange={(e) => handleAlterarEtapa(e.target.value)}
              className="input-field"
              style={{ width: 'auto', minWidth: '210px', padding: '6px 10px', fontSize: '0.8rem' }}
            >
              {ETAPAS_ATENDIMENTO.map((et) => (
                <option key={et.id} value={et.id}>
                  {et.label}
                </option>
              ))}
            </select>

            {proximaEtapa && (
              <button
                type="button"
                disabled={alterandoStatus}
                onClick={() => handleAlterarEtapa(proximaEtapa.id)}
                className="btn btn-primary"
                style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                title={`Avançar para ${proximaEtapa.label}`}
              >
                Avançar p/ {proximaEtapa.label.replace(/^\d+\.\s*/, '')} <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Alertas */}
        {errorMsg && (
          <div style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', padding: '10px 14px', borderRadius: '6px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem' }}>
            <AlertCircle size={16} /> {errorMsg}
          </div>
        )}
        {sucessoMsg && (
          <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', padding: '10px 14px', borderRadius: '6px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem' }}>
            <CheckCircle2 size={16} /> {sucessoMsg}
          </div>
        )}

        {/* Sub-Abas do Fluxo Técnico e Comercial */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '12px', marginBottom: '20px' }}>
          <button
            onClick={() => setSubAba('FOTOS')}
            className={`btn ${subAba === 'FOTOS' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.82rem', padding: '7px 14px' }}
          >
            <Camera size={15} /> Fotos ({fotosAtendimento.length})
          </button>

          <button
            onClick={() => setSubAba('DIAGNOSTICO')}
            className={`btn ${subAba === 'DIAGNOSTICO' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.82rem', padding: '7px 14px' }}
          >
            <Stethoscope size={15} /> 1. Diagnóstico ({diagnosticos.length})
          </button>

          <button
            onClick={() => setSubAba('ORCAMENTOS')}
            className={`btn ${subAba === 'ORCAMENTOS' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.82rem', padding: '7px 14px' }}
          >
            <FileSpreadsheet size={15} /> 2. Orçamento ({versoes.length})
          </button>

          <button
            onClick={() => setSubAba('APROVACAO')}
            className={`btn ${subAba === 'APROVACAO' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.82rem', padding: '7px 14px' }}
          >
            <UserCheck size={15} /> 3. Aprovação
          </button>

          <button
            onClick={() => setSubAba('ORDEM_SERVICO')}
            className={`btn ${subAba === 'ORDEM_SERVICO' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.82rem', padding: '7px 14px' }}
          >
            <Wrench size={15} /> 4. Execução / OS {osVinculada ? `(${osVinculada.codigoFormatado})` : ''}
          </button>

          <button
            onClick={() => setSubAba('INSPECAO')}
            className={`btn ${subAba === 'INSPECAO' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.82rem', padding: '7px 14px' }}
          >
            <ShieldCheck size={15} /> 5. Inspeção ({inspecoes.length})
          </button>

          <button
            onClick={() => setSubAba('FINANCEIRO_ENTREGA')}
            className={`btn ${subAba === 'FINANCEIRO_ENTREGA' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.82rem', padding: '7px 14px' }}
          >
            <KeyRound size={15} /> 6. Cobrança & Entrega {entrega ? '✓' : ''}
          </button>

          <button
            onClick={() => setSubAba('COMPLEMENTOS_GARANTIA')}
            className={`btn ${subAba === 'COMPLEMENTOS_GARANTIA' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.82rem', padding: '7px 14px' }}
          >
            <Truck size={15} /> 7. Terceiros & Garantia ({servicosTerceiros.length + garantiasOrigem.length})
          </button>
        </div>

        {/* SUB-ABA FOTOS: ANEXOS FOTOGRÁFICOS EM TODO O PROCESSO (TODOS OS PLANOS) */}
        {subAba === 'FOTOS' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{
              background: 'rgba(14, 165, 233, 0.05)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              padding: '18px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Camera size={18} color="var(--primary)" />
                  <h4 style={{ fontSize: '0.98rem', fontWeight: 700 }}>Anexar Fotos ao Atendimento / Etapa</h4>
                </div>
                <span className="badge badge-green">Incluso em todos os planos</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px', alignItems: 'end' }}>
                <div>
                  <label className="input-label">Etapa do Processo</label>
                  <select
                    value={etapaFoto}
                    onChange={(e) => setEtapaFoto(e.target.value)}
                    className="input-field"
                  >
                    {ETAPAS_FOTO.map((et) => (
                      <option key={et.id} value={et.id}>
                        {et.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="input-label">Legenda / Observação (Opcional)</label>
                  <input
                    type="text"
                    value={descricaoFoto}
                    onChange={(e) => setDescricaoFoto(e.target.value)}
                    placeholder="Ex: Vazamento no retentor / Pastilha gasta"
                    className="input-field"
                  />
                </div>

                <div>
                  <label
                    className="btn btn-primary"
                    style={{ width: '100%', cursor: enviandoFoto ? 'wait' : 'pointer', justifyContent: 'center' }}
                  >
                    <Upload size={16} />
                    {enviandoFoto ? 'Enviando fotos...' : 'Selecionar / Tirar Fotos'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={enviandoFoto}
                      onChange={handleUploadFotosProcesso}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Filtros por Etapa */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setFiltroEtapaFoto('TODAS')}
                className={`btn ${filtroEtapaFoto === 'TODAS' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '5px 10px', fontSize: '0.75rem' }}
              >
                Todas ({fotosAtendimento.length})
              </button>
              {ETAPAS_FOTO.map((et) => {
                const count = fotosAtendimento.filter((f) => f.etapa === et.id).length;
                if (count === 0) return null;
                return (
                  <button
                    key={et.id}
                    type="button"
                    onClick={() => setFiltroEtapaFoto(et.id)}
                    className={`btn ${filtroEtapaFoto === et.id ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                  >
                    {et.label.split(' / ')[0]} ({count})
                  </button>
                );
              })}
            </div>

            {/* Galeria de Fotos */}
            {fotosFiltradas.length === 0 ? (
              <div style={{
                padding: '36px 20px',
                textAlign: 'center',
                color: 'var(--text-muted)',
                border: '1px dashed var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
              }}>
                <Camera size={32} style={{ margin: '0 auto 10px auto', opacity: 0.5 }} />
                <p style={{ fontSize: '0.88rem' }}>
                  Nenhuma foto registrada {filtroEtapaFoto !== 'TODAS' ? 'nesta etapa' : 'neste atendimento'} ainda.
                </p>
                <p style={{ fontSize: '0.78rem', marginTop: '4px' }}>
                  Anexe fotos da recepção, diagnóstico, peças trocadas, execução, inspeção ou entrega.
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '14px' }}>
                {fotosFiltradas.map((foto) => (
                  <div
                    key={foto.id}
                    style={{
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      overflow: 'hidden',
                      background: 'var(--bg-card)',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    <div
                      style={{ position: 'relative', height: '150px', background: '#0f172a', cursor: 'pointer' }}
                      onClick={() => setFotoZoom(foto)}
                    >
                      <img
                        src={foto.url}
                        alt={foto.legenda || foto.etapa}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <span
                        className="badge badge-blue"
                        style={{ position: 'absolute', top: '8px', left: '8px', fontSize: '0.66rem', background: 'rgba(15, 23, 42, 0.85)', color: '#fff' }}
                      >
                        {ETAPAS_FOTO.find((e) => e.id === foto.etapa)?.label.split(' / ')[0] || foto.etapa}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFotoZoom(foto);
                        }}
                        style={{
                          position: 'absolute',
                          bottom: '8px',
                          right: '8px',
                          background: 'rgba(15, 23, 42, 0.78)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '5px',
                          cursor: 'pointer',
                        }}
                        title="Ampliar foto"
                      >
                        <ZoomIn size={14} />
                      </button>
                    </div>
                    <div style={{ padding: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {foto.legenda || 'Registro fotográfico'}
                        </div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          {foto.dataHora ? new Date(foto.dataHora).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleExcluirFoto(foto.id)}
                        className="btn btn-secondary"
                        style={{ padding: '5px 7px', color: '#ef4444' }}
                        title="Remover foto"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SUB-ABA 1: DIAGNÓSTICO TÉCNICO (HU-010) */}
        {subAba === 'DIAGNOSTICO' && (
          <div>
            {/* Lista de Diagnósticos Anteriores */}
            {diagnosticos.length > 0 && (
              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '10px', color: '#38bdf8' }}>
                  Pareceres Técnicos Emitidos:
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {diagnosticos.map((diag) => (
                    <div key={diag.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.92rem' }}>
                          Mecânico: {diag.responsavelTecnico?.nome || 'Técnico Responsável'}
                        </span>
                        <span className="badge badge-blue">{diag.conclusao.replace(/_/g, ' ')}</span>
                      </div>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-main)', marginBottom: '6px' }}>
                        <strong>Constatações:</strong> {diag.constatacoes}
                      </p>
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        <strong>Procedimento Recomendado:</strong> {diag.procedimentoRecomendado || diag.relatoTecnico}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Fotos do Diagnóstico Técnico (Acesso direto sem trocar de aba) */}
            <div style={{
              background: 'rgba(139, 92, 246, 0.06)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              padding: '14px 16px',
              marginBottom: '16px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Camera size={16} color="#8b5cf6" /> Fotos do Diagnóstico ({fotosAtendimento.filter((f) => f.etapa === 'DIAGNOSTICO').length})
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Anexe fotos das avarias, desmontagem ou peça para comprovar o laudo técnico ao cliente.
                  </div>
                </div>
                <label className="btn btn-secondary" style={{ cursor: enviandoFoto ? 'wait' : 'pointer', fontSize: '0.78rem', padding: '6px 12px' }}>
                  <Upload size={14} /> {enviandoFoto ? 'Enviando...' : '+ Anexar Fotos do Diagnóstico'}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={enviandoFoto}
                    onChange={(e) => handleUploadFotosProcesso(e, 'DIAGNOSTICO')}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
              {fotosAtendimento.filter((f) => f.etapa === 'DIAGNOSTICO').length > 0 && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                  {fotosAtendimento
                    .filter((f) => f.etapa === 'DIAGNOSTICO')
                    .map((foto) => (
                      <img
                        key={foto.id}
                        src={foto.url}
                        alt={foto.legenda}
                        onClick={() => setFotoZoom(foto)}
                        style={{
                          width: '74px',
                          height: '58px',
                          objectFit: 'cover',
                          borderRadius: '6px',
                          border: '1px solid var(--border-subtle)',
                          cursor: 'pointer',
                        }}
                        title={foto.legenda}
                      />
                    ))}
                </div>
              )}
            </div>

            {/* Formulário Novo Diagnóstico */}
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '20px' }}>
              <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Stethoscope size={18} color="var(--primary)" /> Registrar Novo Laudo / Diagnóstico Técnico
              </h4>

              <form onSubmit={handleSalvarDiagnostico} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label className="input-label">Constatações da Avaliação / Desmontagem / Falhas Identificadas</label>
                  <textarea
                    required
                    rows={2}
                    value={constatacoes}
                    onChange={(e) => setConstatacoes(e.target.value)}
                    placeholder={
                      isObjetoBancada
                        ? 'Ex: Trinca estrutural na base metálica, necessidade de reforço com solda MIG e acabamento...'
                        : 'Ex: Pastilhas de freio dianteiras gastas abaixo do limite mínimo (menos de 2mm), discos com sulcos acentuados...'
                    }
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="input-label">Relato Detalhado dos Procedimentos e Testes Realizados</label>
                  <textarea
                    required
                    rows={2}
                    value={relatoTecnico}
                    onChange={(e) => setRelatoTecnico(e.target.value)}
                    placeholder={
                      isObjetoBancada
                        ? 'Ex: Inspeção na bancada identificou fadiga na solda antiga e desalinhamento do encaixe...'
                        : 'Ex: Teste de rodagem comprovou trepidação no pedal. Verificação em elevador constatou desgaste crítico no sistema de frenagem...'
                    }
                    className="input-field"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label className="input-label">Conclusão Técnica</label>
                    <select
                      value={conclusao}
                      onChange={(e) => setConclusao(e.target.value)}
                      className="input-field"
                    >
                      <option value="PROCEDE_REPARO">Procede Reparo Imediato</option>
                      <option value="AGUARDANDO_DESMONTAGEM">Aguardando Desmontagem Adicional</option>
                      <option value="INCONCLUSIVO">Inconclusivo / Teste em Andamento</option>
                      <option value="SEM_DEFEITO_CONSTATADO">Sem Defeito Constatado</option>
                    </select>
                  </div>

                  <div>
                    <label className="input-label">Procedimento Recomendado</label>
                    <input
                      type="text"
                      value={procedimentoRecomendado}
                      onChange={(e) => setProcedimentoRecomendado(e.target.value)}
                      placeholder={
                        isObjetoBancada
                          ? 'Ex: Solda reforçada, desempeno na bancada e pintura protetiva'
                          : 'Ex: Substituição das pastilhas e retífica/troca dos discos dianteiros'
                      }
                      className="input-field"
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', flexWrap: 'wrap', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setSubAba('ORCAMENTOS')}
                    className="btn btn-secondary"
                    style={{ fontSize: '0.82rem' }}
                  >
                    Avançar para Montar Orçamento <ArrowRight size={14} />
                  </button>
                  <button type="submit" disabled={salvandoDiag} className="btn btn-primary">
                    {salvandoDiag ? 'Registrando...' : 'Gravar Laudo Técnico'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* SUB-ABA 2: ORÇAMENTO VERSIONADO (HU-011) */}
        {subAba === 'ORCAMENTOS' && (
          <div>
            {!criandoVersao ? (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h4 style={{ fontSize: '1rem', fontWeight: 700 }}>Versões Comerciais da Proposta</h4>
                  <button onClick={() => setCriandoVersao(true)} className="btn btn-primary">
                    <Plus size={16} /> Nova Revisão de Orçamento
                  </button>
                </div>

                {versoes.length === 0 ? (
                  <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    Nenhum orçamento emitido ainda. Clique em "Nova Revisão de Orçamento" para adicionar peças e serviços.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {versoes.map((v) => (
                      <div key={v.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: '20px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                          <div>
                            <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--primary)' }}>
                              Orçamento — Versão {v.numeroVersao}
                            </span>
                            <span className="badge badge-purple" style={{ marginLeft: '10px' }}>
                              {v.status}
                            </span>
                          </div>

                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#34d399' }}>
                              R$ {Number(v.valorTotalFinal).toFixed(2)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleEnviarOrcamentoWhatsApp(v)}
                              className="btn btn-primary"
                              style={{
                                fontSize: '0.78rem',
                                padding: '6px 12px',
                                background: '#16a34a',
                                borderColor: '#16a34a',
                              }}
                              title={`Enviar orçamento pelo WhatsApp para ${atendimento.cliente.telefone || 'cliente'}`}
                            >
                              <MessageCircle size={14} /> Enviar no WhatsApp
                            </button>
                            {v.status === 'RASCUNHO' && (
                              <button
                                onClick={() => handleApresentarProposta(v.id)}
                                className="btn btn-secondary"
                                style={{ fontSize: '0.78rem', padding: '6px 10px' }}
                              >
                                <Send size={14} /> Marcar Apresentado
                              </button>
                            )}
                            {v.status !== 'APROVADA_TOTAL' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setVersaoSelecionada(v);
                                  const inicial: Record<string, 'APROVADO' | 'RECUSADO'> = {};
                                  v.itens.forEach((it) => {
                                    inicial[it.id] = it.decisao === 'RECUSADO' ? 'RECUSADO' : 'APROVADO';
                                  });
                                  setDecisoesItens(inicial);
                                  setSubAba('APROVACAO');
                                }}
                                className="btn btn-secondary"
                                style={{ fontSize: '0.78rem', padding: '6px 10px', borderColor: 'var(--primary)', color: 'var(--primary)' }}
                              >
                                <CheckCircle2 size={14} /> Registrar Aprovação
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Itens da Versão */}
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem', marginTop: '10px' }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }}>
                              <th style={{ padding: '8px' }}>Tipo</th>
                              <th style={{ padding: '8px' }}>Descrição</th>
                              <th style={{ padding: '8px' }}>Qtd</th>
                              <th style={{ padding: '8px' }}>Unitário</th>
                              <th style={{ padding: '8px' }}>Total</th>
                              <th style={{ padding: '8px' }}>Decisão</th>
                            </tr>
                          </thead>
                          <tbody>
                            {v.itens.map((it) => (
                              <tr key={it.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                                <td style={{ padding: '8px' }}>
                                  <span className={`badge ${it.tipo === 'PECA' ? 'badge-amber' : 'badge-blue'}`}>
                                    {it.tipo}
                                  </span>
                                </td>
                                <td style={{ padding: '8px', fontWeight: 500 }}>{it.descricao}</td>
                                <td style={{ padding: '8px' }}>{Number(it.quantidade)} {it.unidadeMedida}</td>
                                <td style={{ padding: '8px' }}>R$ {Number(it.valorUnitario).toFixed(2)}</td>
                                <td style={{ padding: '8px', fontWeight: 600 }}>R$ {Number(it.valorTotal).toFixed(2)}</td>
                                <td style={{ padding: '8px' }}>
                                  <span className={`badge ${it.decisao === 'APROVADO' ? 'badge-green' : it.decisao === 'RECUSADO' ? 'badge-amber' : 'badge-blue'}`}>
                                    {it.decisao}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Formulário Criar Versão */
              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h4 style={{ fontSize: '1rem', fontWeight: 700 }}>Nova Revisão de Orçamento</h4>
                  <button onClick={() => setCriandoVersao(false)} className="btn btn-secondary" style={{ fontSize: '0.8rem' }}>
                    Voltar
                  </button>
                </div>

                <form onSubmit={handleSalvarVersaoOrcamento} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {/* Tabela de Itens */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span className="input-label" style={{ marginBottom: 0 }}>Itens de Peças e Mão de Obra / Serviços</span>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        {catalogoServicos.length > 0 && (
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              const srv = catalogoServicos.find((s) => s.id === e.target.value);
                              if (srv) {
                                setItensNovoOrcamento((prev) => [
                                  ...prev,
                                  {
                                    tipo: 'SERVICO',
                                    descricao: srv.nome,
                                    quantidade: 1,
                                    unidadeMedida: 'UN',
                                    valorUnitario: Number(srv.valorSugerido) || 0,
                                    valorDesconto: 0,
                                  },
                                ]);
                              }
                              e.target.value = '';
                            }}
                            className="input-field"
                            style={{ width: 'auto', maxWidth: '280px', padding: '5px 10px', fontSize: '0.76rem' }}
                          >
                            <option value="">+ Inserir do Catálogo de Serviços...</option>
                            {catalogoServicos.map((s) => (
                              <option key={s.id} value={s.id}>
                                [{s.codigo}] {s.nome} — R$ {Number(s.valorSugerido).toFixed(2)}
                              </option>
                            ))}
                          </select>
                        )}
                        <button type="button" onClick={handleAddItem} className="btn btn-secondary" style={{ fontSize: '0.74rem', padding: '5px 10px' }}>
                          <Plus size={13} /> Adicionar Item Manual
                        </button>
                      </div>
                    </div>

                    {itensNovoOrcamento.map((it, idx) => (
                      <div key={idx} style={{ display: 'grid', gridTemplateColumns: '100px 2fr 70px 60px 100px 36px', gap: '8px', alignItems: 'center' }}>
                        <select
                          value={it.tipo}
                          onChange={(e) => handleItemChange(idx, 'tipo', e.target.value)}
                          className="input-field"
                        >
                          <option value="SERVICO">Serviço</option>
                          <option value="PECA">Peça</option>
                        </select>

                        <input
                          type="text"
                          required
                          value={it.descricao}
                          onChange={(e) => handleItemChange(idx, 'descricao', e.target.value)}
                          placeholder="Descrição do item"
                          className="input-field"
                        />

                        <input
                          type="number"
                          required
                          min={0.1}
                          step="any"
                          value={it.quantidade}
                          onChange={(e) => handleItemChange(idx, 'quantidade', e.target.value)}
                          className="input-field"
                          placeholder="Qtd"
                        />

                        <input
                          type="text"
                          value={it.unidadeMedida}
                          onChange={(e) => handleItemChange(idx, 'unidadeMedida', e.target.value)}
                          className="input-field"
                          placeholder="UN"
                        />

                        <input
                          type="number"
                          required
                          min={0}
                          step="0.01"
                          value={it.valorUnitario}
                          onChange={(e) => handleItemChange(idx, 'valorUnitario', e.target.value)}
                          className="input-field"
                          placeholder="R$ Unit"
                        />

                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="btn btn-secondary"
                          style={{ padding: '8px', color: '#f87171' }}
                          title="Remover Item"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
                    <div>
                      <label className="input-label">Validade da Proposta (Dias)</label>
                      <input
                        type="number"
                        value={validadeDias}
                        onChange={(e) => setValidadeDias(Number(e.target.value))}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="input-label">Observações Comerciais / Condições</label>
                      <input
                        type="text"
                        value={obsComerciais}
                        onChange={(e) => setObsComerciais(e.target.value)}
                        placeholder="Ex: Peças originais com garantia de 1 ano, pagamento em até 6x sem juros"
                        className="input-field"
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                    <button type="button" onClick={() => setCriandoVersao(false)} className="btn btn-secondary">
                      Cancelar
                    </button>
                    <button type="submit" disabled={salvandoOrc} className="btn btn-primary">
                      {salvandoOrc ? 'Criando Versão...' : 'Criar Versão do Orçamento'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}

        {/* SUB-ABA 3: DECISÃO COMERCIAL POR ITEM (HU-012/013) */}
        {subAba === 'APROVACAO' && (
          <div>
            {versoes.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                Crie um orçamento antes de registrar a decisão comercial.
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <div>
                    <h4 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                      Registro de Aprovação Rastreável por Item (DOC-003, DOC-004)
                    </h4>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      O cliente pode aprovar integralmente ou selecionar apenas os itens prioritários.
                    </p>
                  </div>

                  {/* Seletor de versão */}
                  <select
                    value={versaoSelecionada?.id}
                    onChange={(e) => {
                      const v = versoes.find((item) => item.id === e.target.value);
                      if (v) setVersaoSelecionada(v);
                    }}
                    className="input-field"
                    style={{ width: '180px' }}
                  >
                    {versoes.map((v) => (
                      <option key={v.id} value={v.id}>
                        Versão {v.numeroVersao} ({v.status})
                      </option>
                    ))}
                  </select>
                </div>

                {versaoSelecionada && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {/* Lista de itens para decisão */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {versaoSelecionada.itens.map((it) => {
                        const decisaoAtual = decisoesItens[it.id] || 'APROVADO';
                        return (
                          <div
                            key={it.id}
                            style={{
                              background: 'rgba(255,255,255,0.02)',
                              border: `1px solid ${decisaoAtual === 'APROVADO' ? '#10b98140' : '#ef444440'}`,
                              borderRadius: 'var(--radius-sm)',
                              padding: '12px 16px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{it.descricao}</div>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                {it.tipo} • {Number(it.quantidade)} {it.unidadeMedida} • R$ {Number(it.valorTotal).toFixed(2)}
                              </div>
                            </div>

                            <div style={{ display: 'flex', gap: '8px' }}>
                              <button
                                type="button"
                                onClick={() => setDecisoesItens({ ...decisoesItens, [it.id]: 'APROVADO' })}
                                className={`btn ${decisaoAtual === 'APROVADO' ? 'btn-primary' : 'btn-secondary'}`}
                                style={{ fontSize: '0.78rem', padding: '6px 12px' }}
                              >
                                <CheckCircle2 size={14} /> Aprovar
                              </button>
                              <button
                                type="button"
                                onClick={() => setDecisoesItens({ ...decisoesItens, [it.id]: 'RECUSADO' })}
                                className="btn btn-secondary"
                                style={{
                                  fontSize: '0.78rem',
                                  padding: '6px 12px',
                                  borderColor: decisaoAtual === 'RECUSADO' ? '#ef4444' : undefined,
                                  color: decisaoAtual === 'RECUSADO' ? '#f87171' : undefined,
                                }}
                              >
                                <XCircle size={14} /> Recusar
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Dados da Autorização Rastreável */}
                    <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '16px' }}>
                      <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#38bdf8', marginBottom: '12px' }}>
                        Evidência da Autorização Comercial (DOC-004 e DOC-013)
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '10px' }}>
                        <div>
                          <label className="input-label">Canal de Autorização</label>
                          <select
                            value={canalAprovacao}
                            onChange={(e) => setCanalAprovacao(e.target.value as any)}
                            className="input-field"
                          >
                            <option value="WHATSAPP">WhatsApp (Mensagem de Áudio/Texto)</option>
                            <option value="PRESENCIAL">Presencial (Assinatura no Balcão)</option>
                            <option value="TELEFONE">Ligação Telefônica Gravada</option>
                            <option value="EMAIL">E-mail Formal</option>
                          </select>
                        </div>

                        <div>
                          <label className="input-label">Nome do Autorizador / Cliente</label>
                          <input
                            type="text"
                            required
                            value={autorizadorNome}
                            onChange={(e) => setAutorizadorNome(e.target.value)}
                            className="input-field"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="input-label">Evidência / Observações da Aprovação</label>
                        <input
                          type="text"
                          value={evidenciaTexto}
                          onChange={(e) => setEvidenciaTexto(e.target.value)}
                          className="input-field"
                          placeholder="Ex: Áudio do cliente às 14:32 autorizando a troca das pastilhas"
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
                      <button
                        type="button"
                        disabled={salvandoDecisao}
                        onClick={() => handleConfirmarDecisao(versaoSelecionada.id)}
                        className="btn btn-primary"
                        style={{ minWidth: '220px' }}
                      >
                        <Check size={16} /> {salvandoDecisao ? 'Gravando...' : 'Confirmar Decisão e Liberar OS'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* SUB-ABA 4: ORDEM DE SERVIÇO & EXECUÇÃO TÉCNICA (HU-014 a HU-016) */}
        {subAba === 'ORDEM_SERVICO' && (
          <div>
            {!osVinculada ? (
              <div style={{
                textAlign: 'center',
                padding: '40px 20px',
                background: 'rgba(255,255,255,0.02)',
                borderRadius: 'var(--radius-sm)',
                border: '1px dashed var(--border-subtle)',
              }}>
                <Wrench size={40} color="var(--primary)" style={{ margin: '0 auto 12px auto' }} />
                <h4 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '6px' }}>
                  Nenhuma Ordem de Serviço Planejada
                </h4>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', maxWidth: '480px', margin: '0 auto 20px auto' }}>
                  A Ordem de Serviço consolida as tarefas dos mecânicos e vincula as reservas de peças a serem consumidas do estoque.
                </p>

                <button
                  type="button"
                  disabled={planejandoOS}
                  onClick={handlePlanejarOSAutomatico}
                  className="btn btn-primary"
                  style={{ padding: '10px 20px' }}
                >
                  <Wrench size={16} /> {planejandoOS ? 'Planejando OS...' : 'Gerar Ordem de Serviço com Itens Aprovados (HU-014)'}
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Header da OS */}
                <div style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '18px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--primary)' }}>
                        {osVinculada.codigoFormatado}
                      </span>
                      <span className={`badge ${
                        osVinculada.status === 'CONCLUIDA' ? 'badge-green' :
                        osVinculada.status === 'EM_ANDAMENTO' ? 'badge-amber' : 'badge-purple'
                      }`}>
                        {osVinculada.status}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      Mecânico Responsável: <strong>{osVinculada.mecanicoResponsavel || 'Equipe Geral'}</strong> • Criada em: {new Date(osVinculada.criadoEm).toLocaleString('pt-BR')}
                    </div>
                  </div>

                  {osVinculada.status !== 'CONCLUIDA' && (
                    <button
                      onClick={() => handleConcluirOSNoModal(osVinculada.id)}
                      className="btn btn-primary"
                      style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <CheckCircle2 size={16} /> Finalizar OS & Liberar P/ Inspeção
                    </button>
                  )}
                </div>

                {/* Progresso */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '6px' }}>
                    <span>Progresso das Atividades</span>
                    <span style={{ fontWeight: 700 }}>
                      {osVinculada.atividades.filter((a) => a.status === 'CONCLUIDA').length} de {osVinculada.atividades.length} concluídas
                    </span>
                  </div>
                  <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.06)', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{
                      width: `${osVinculada.atividades.length > 0 ? (osVinculada.atividades.filter((a) => a.status === 'CONCLUIDA').length / osVinculada.atividades.length) * 100 : 0}%`,
                      height: '100%',
                      background: osVinculada.status === 'CONCLUIDA' ? '#10b981' : 'var(--primary)',
                    }} />
                  </div>
                </div>

                {/* Lista de Atividades com Apontamento Rápido */}
                <div>
                  <h5 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '10px' }}>Atividades da Oficina:</h5>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {osVinculada.atividades.map((ativ) => (
                      <div
                        key={ativ.id}
                        style={{
                          padding: '12px 16px',
                          borderRadius: 'var(--radius-sm)',
                          background: 'rgba(255,255,255,0.02)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{ativ.descricao}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                            Estimado: {ativ.tempoEstimadoMinutos} min • Realizado: {ativ.tempoRealizadoMinutos} min • Mecânico: {ativ.mecanico?.nome || 'Atribuído na bancada'}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span className={`badge ${
                            ativ.status === 'CONCLUIDA' ? 'badge-green' :
                            ativ.status === 'EM_EXECUCAO' ? 'badge-amber' : 'badge-gray'
                          }`}>
                            {ativ.status}
                          </span>

                          {osVinculada.status !== 'CONCLUIDA' && ativ.status !== 'CONCLUIDA' && (
                            <div style={{ display: 'flex', gap: '6px' }}>
                              {ativ.status !== 'EM_EXECUCAO' && (
                                <button
                                  type="button"
                                  onClick={() => handleApontarAtividadeNoModal(ativ.id, 'EM_EXECUCAO')}
                                  className="btn btn-secondary"
                                  style={{ padding: '4px 8px', fontSize: '0.72rem', color: '#34d399' }}
                                  title="Iniciar"
                                >
                                  <Play size={12} /> Iniciar
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleApontarAtividadeNoModal(ativ.id, 'CONCLUIDA')}
                                className="btn btn-primary"
                                style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                                title="Concluir"
                              >
                                <CheckCircle2 size={12} /> Concluir
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SUB-ABA 5: INSPEÇÃO FINAL DE QUALIDADE (HU-019) */}
        {subAba === 'INSPECAO' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Lista de Inspeções Anteriores */}
            {inspecoes.length > 0 && (
              <div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '10px', color: '#38bdf8' }}>
                  Inspeções Realizadas ({inspecoes.length})
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {inspecoes.map((insp) => (
                    <div
                      key={insp.id}
                      style={{
                        background: 'rgba(255,255,255,0.02)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '16px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <div>
                          <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                            Inspetor: {insp.inspetor?.nome || 'Inspetor de Qualidade'}
                          </span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '8px' }}>
                            • {new Date(insp.criadoEm).toLocaleString('pt-BR')}
                          </span>
                        </div>
                        <span className={`badge ${
                          insp.resultado === 'APROVADO_TOTAL' ? 'badge-green' :
                          insp.resultado === 'APROVADO_COM_RESSALVA' ? 'badge-amber' : 'badge-danger'
                        }`}>
                          {insp.resultado.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <p style={{ fontSize: '0.85rem', marginBottom: '6px' }}>
                        <strong>Constatações:</strong> {insp.constatacoes}
                      </p>
                      {insp.quilometragemTeste && (
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          Odômetro no teste de rodagem: <strong>{insp.quilometragemTeste} km</strong>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Form Nova Inspeção */}
            {statusAtual !== 'ENTREGUE' && (
              <div style={{
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                padding: '20px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                  <ShieldCheck size={18} color="var(--primary)" />
                  <h4 style={{ fontSize: '1rem', fontWeight: 700 }}>Registrar Inspeção de Qualidade (HU-019)</h4>
                </div>

                <form onSubmit={handleRegistrarInspecao} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label className="input-label">Resultado do Check-out *</label>
                      <select
                        value={inspResultado}
                        onChange={(e) => setInspResultado(e.target.value as any)}
                        className="input-field"
                      >
                        <option value="APROVADO_TOTAL">Aprovado Total (Liberado p/ Entrega)</option>
                        <option value="APROVADO_COM_RESSALVA">Aprovado com Ressalva Operacional</option>
                        <option value="REPROVADO">Reprovado (Retorna para Oficina)</option>
                      </select>
                    </div>

                    <div>
                      <label className="input-label">
                        {isObjetoBancada ? 'Referência / Controle (Opcional)' : 'Km após teste de rodagem'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={inspKmTeste}
                        onChange={(e) => setInspKmTeste(Number(e.target.value))}
                        className="input-field"
                        disabled={isObjetoBancada}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="input-label">Parecer Técnico / Constatações *</label>
                    <textarea
                      rows={3}
                      required
                      placeholder="Descreva o teste de rodagem, funcionamento dos itens reparados, ausência de ruídos ou anomalias..."
                      value={inspConstatacoes}
                      onChange={(e) => setInspConstatacoes(e.target.value)}
                      className="input-field"
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" disabled={salvandoInsp} className="btn btn-primary">
                      {salvandoInsp ? 'Gravando...' : 'Emitir Laudo de Inspeção'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}

        {/* SUB-ABA 6: FINANCEIRO & ENTREGA DO VEÍCULO (HU-020 a HU-022) */}
        {subAba === 'FINANCEIRO_ENTREGA' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Bloco 1: Cobrança */}
            <div style={{
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              padding: '20px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <DollarSign size={18} color="var(--primary)" />
                  <h4 style={{ fontSize: '1rem', fontWeight: 700 }}>Contas a Receber / Cobrança (HU-020)</h4>
                </div>
                {cobranca && (
                  <span className={`badge ${cobranca.status === 'LIQUIDADA' ? 'badge-green' : 'badge-amber'}`}>
                    {cobranca.status.replace('_', ' ')}
                  </span>
                )}
              </div>

              {!cobranca ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    {valorOrcamentoAprovado > 0
                      ? `Valor calculado pelo orçamento: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valorOrcamentoAprovado)}. Você pode aplicar desconto ou informar um valor manual.`
                      : 'Nenhum orçamento formal encontrado. Informe o valor do serviço abaixo para gerar a cobrança diretamente.'}
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', alignItems: 'end' }}>
                    <div>
                      <label className="input-label">
                        {valorOrcamentoAprovado > 0 ? 'Valor Manual (opcional)' : 'Valor da Cobrança (R$) *'}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder={valorOrcamentoAprovado > 0 ? `Padrão: ${valorOrcamentoAprovado.toFixed(2)}` : 'Ex: 350.00'}
                        value={cobValorManual}
                        onChange={(e) => setCobValorManual(e.target.value)}
                        className="input-field"
                      />
                    </div>

                    <div>
                      <label className="input-label">Desconto (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0,00"
                        value={cobDesconto}
                        onChange={(e) => setCobDesconto(e.target.value)}
                        className="input-field"
                      />
                    </div>

                    <div>
                      <label className="input-label">Parcelamento</label>
                      <select
                        value={cobNumParcelas}
                        onChange={(e) => setCobNumParcelas(Number(e.target.value))}
                        className="input-field"
                      >
                        <option value={1}>1x À Vista</option>
                        <option value={2}>2x Parcelado</option>
                        <option value={3}>3x Parcelado</option>
                        <option value={4}>4x Parcelado</option>
                        <option value={6}>6x Parcelado</option>
                        <option value={10}>10x Parcelado</option>
                        <option value={12}>12x Parcelado</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={gerandoCob || (valorOrcamentoAprovado <= 0 && (!cobValorManual || Number(cobValorManual) <= 0))}
                      onClick={handleGerarCobranca}
                      className="btn btn-primary"
                      style={{ height: '42px' }}
                    >
                      <DollarSign size={16} /> {gerandoCob ? 'Gerando...' : 'Gerar Cobrança'}
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                    gap: '12px',
                    background: 'rgba(255,255,255,0.02)',
                    padding: '12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                  }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>CÓDIGO COBRANÇA</div>
                      <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--primary)' }}>{cobranca.codigoFormatado}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>DESCONTO</div>
                      <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--accent-amber)' }}>
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cobranca.valorDesconto)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>VALOR LÍQUIDO</div>
                      <div style={{ fontSize: '1rem', fontWeight: 700 }}>
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cobranca.valorLiquido)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>VALOR RECEBIDO</div>
                      <div style={{ fontSize: '1rem', fontWeight: 700, color: '#10b981' }}>
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cobranca.valorRecebido)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>SALDO PENDENTE</div>
                      <div style={{ fontSize: '1rem', fontWeight: 700, color: cobranca.saldoDevedor > 0 ? '#ef4444' : '#10b981' }}>
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cobranca.saldoDevedor)}
                      </div>
                    </div>
                  </div>

                  {/* Ações rápidas da Cobrança */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {cobranca.saldoDevedor > 0 && (
                        <button
                          type="button"
                          onClick={() => setModalCalculadora(true)}
                          className="btn btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.78rem', borderColor: '#10b981', color: '#10b981' }}
                        >
                          <Calculator size={14} /> Repassar Taxa Maquininha / PIX
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleImprimirRecibo}
                        className="btn btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                      >
                        <Printer size={14} /> Imprimir Recibo
                      </button>
                    </div>

                    {cobranca.valorRecebido === 0 && (
                      <button
                        type="button"
                        disabled={cancelandoCob}
                        onClick={handleCancelarCobranca}
                        className="btn btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '0.76rem', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.4)' }}
                      >
                        <Trash2 size={13} /> {cancelandoCob ? 'Cancelando...' : 'Cancelar / Reemitir Cobrança'}
                      </button>
                    )}
                  </div>

                  {/* Baixa rápida de pagamento se houver saldo */}
                  {cobranca.saldoDevedor > 0 && (
                    <form onSubmit={handleRegistrarRecebimentoNoModal} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', alignItems: 'flex-end' }}>
                      <div>
                        <label className="input-label">Valor a Receber (R$)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          value={recValor}
                          onChange={(e) => setRecValor(Number(e.target.value))}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="input-label">Meio de Pagamento</label>
                        <select
                          value={recMeio}
                          onChange={(e) => setRecMeio(e.target.value)}
                          className="input-field"
                        >
                          <option value="PIX">PIX</option>
                          <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                          <option value="CARTAO_DEBITO">Cartão de Débito</option>
                          <option value="DINHEIRO">Dinheiro</option>
                          <option value="BOLETO">Boleto Bancário</option>
                          <option value="TRANSFERENCIA">Transferência / TED</option>
                        </select>
                      </div>
                      <div>
                        <label className="input-label">Comprovante / Obs.</label>
                        <input
                          type="text"
                          placeholder="NSU, parcelas, repasse..."
                          value={recDetalhes}
                          onChange={(e) => setRecDetalhes(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <button type="submit" disabled={salvandoRec} className="btn btn-primary" style={{ height: '42px', fontSize: '0.82rem' }}>
                        {salvandoRec ? 'Baixando...' : 'Confirmar Recebimento'}
                      </button>
                    </form>
                  )}

                  {/* Pagamentos já registrados */}
                  {cobranca.recebimentos && cobranca.recebimentos.length > 0 && (
                    <div style={{ fontSize: '0.78rem', borderTop: '1px solid var(--border-subtle)', paddingTop: '10px' }}>
                      <div style={{ fontWeight: 700, marginBottom: '6px', color: 'var(--text-muted)' }}>
                        Recebimentos Registrados ({cobranca.recebimentos.length}):
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {cobranca.recebimentos.map((r) => (
                          <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 10px', borderRadius: '6px', background: 'rgba(16, 185, 129, 0.06)' }}>
                            <span>
                              <strong>{r.codigoFormatado}</strong> • {r.meioPagamento.replace(/_/g, ' ')} • {new Date(r.dataHoraRecebimento).toLocaleString('pt-BR')}
                              {r.detalhes ? ` (${r.detalhes})` : ''}
                            </span>
                            <strong style={{ color: '#10b981' }}>
                              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(r.valor)}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bloco 2: Liberação e Entrega do Veículo */}
            <div style={{
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              padding: '20px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <KeyRound size={18} color="var(--primary)" />
                  <h4 style={{ fontSize: '1rem', fontWeight: 700 }}>
                    Liberação e Entrega do {isObjetoBancada ? 'Objeto / Serviço' : 'Veículo'} (HU-022)
                  </h4>
                </div>
                {entrega && <span className="badge badge-green">ENTREGUE</span>}
              </div>

              {entrega ? (
                <div style={{ background: 'rgba(16,185,129,0.05)', border: '1px solid #10b981', borderRadius: 'var(--radius-sm)', padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#34d399', fontWeight: 700, marginBottom: '6px' }}>
                    <CheckCircle2 size={18} /> Veículo Entregue com Sucesso!
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px', marginTop: '10px' }}>
                    <div><strong>Retirado por:</strong> {entrega.nomeRecebedor} ({entrega.documentoRecebedor || 'Doc não informado'})</div>
                    <div><strong>Odômetro Final:</strong> {entrega.quilometragemSaida} km</div>
                    <div><strong>Data da Entrega:</strong> {new Date(entrega.dataHoraEntrega).toLocaleString('pt-BR')}</div>
                    <div><strong>Condição Técnica:</strong> {entrega.condicaoDevolucao.replace(/_/g, ' ')}</div>
                  </div>
                  {entrega.liberadaComDebito && (
                    <div style={{ marginTop: '8px', color: 'var(--accent-amber)', fontSize: '0.78rem' }}>
                      ⚠️ <strong>Entregue com Débito Autorizado:</strong> {entrega.motivoLiberacaoComDebito}
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleRegistrarEntrega} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {cobranca && cobranca.saldoDevedor > 0 && (
                    <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid var(--accent-amber)', borderRadius: 'var(--radius-sm)', padding: '12px', fontSize: '0.82rem', color: 'var(--accent-amber)' }}>
                      ⚠️ <strong>Atenção:</strong> Há saldo financeiro pendente de <strong>{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cobranca.saldoDevedor)}</strong>. A liberação exige autorização de gestor (permissão de alçada <code>ENTREGA_COM_DEBITO</code>) e justificativa formal.
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Nome de Quem Está Retirando *</label>
                      <input
                        type="text"
                        required
                        value={entRecebedor}
                        onChange={(e) => setEntRecebedor(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)', color: 'inherit' }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Documento do Recebedor (CPF/RG)</label>
                      <input
                        type="text"
                        value={entDoc}
                        onChange={(e) => setEntDoc(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)', color: 'inherit' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: isObjetoBancada ? '1fr' : '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label className="input-label">Condição Técnica de Devolução *</label>
                      <select
                        value={entCondicao}
                        onChange={(e) => setEntCondicao(e.target.value)}
                        className="input-field"
                      >
                        <option value="APROVADO_TOTAL">Aprovado Total (Todos os serviços concluídos)</option>
                        <option value="APROVADO_COM_RESSALVA">Aprovado com Ressalva Informada</option>
                        <option value="SEM_REPARO_RETIRADA_SOLICITADA">Sem Reparo (Retirada Solicitada pelo Cliente)</option>
                      </select>
                    </div>

                    {!isObjetoBancada && (
                      <div>
                        <label className="input-label">Odômetro de Saída (Km) *</label>
                        <input
                          type="number"
                          min="0"
                          required
                          value={entKmSaida}
                          onChange={(e) => setEntKmSaida(Number(e.target.value))}
                          className="input-field"
                        />
                      </div>
                    )}
                  </div>

                  {cobranca && cobranca.saldoDevedor > 0 && (
                    <div>
                      <label style={{ fontSize: '0.78rem', color: 'var(--accent-amber)' }}>Justificativa para Liberação com Débito *</label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Faturado para 15 dias para cliente frotista cadastrado"
                        value={entMotivoDebito}
                        onChange={(e) => setEntMotivoDebito(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--accent-amber)', background: 'rgba(255,255,255,0.03)', color: 'inherit' }}
                      />
                    </div>
                  )}

                  <div>
                    <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Observações de Saída</label>
                    <input
                      type="text"
                      placeholder="Ex: Pertences conferidos e devolvidos, manual e chave entregues"
                      value={entObs}
                      onChange={(e) => setEntObs(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)', color: 'inherit' }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
                    <button type="submit" disabled={salvandoEnt} className="btn btn-primary" style={{ padding: '10px 20px' }}>
                      <CheckCircle2 size={16} /> {salvandoEnt ? 'Finalizando...' : 'Confirmar Entrega e Concluir Atendimento'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* SUB-ABA 7: SERVIÇOS DE TERCEIROS E GARANTIA (ENT-006 / HU-023 e HU-025) */}
        {subAba === 'COMPLEMENTOS_GARANTIA' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Seção 1: Serviços de Terceiros e Retíficas */}
            <div className="glass-panel" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Truck size={18} /> Serviços Externos & Retíficas Parceiras (HU-025)
                </h4>
                <span className="badge badge-blue">
                  {servicosTerceiros.length} serviço(s) registrado(s)
                </span>
              </div>

              {servicosTerceiros.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
                  {servicosTerceiros.map((st) => (
                    <div
                      key={st.id}
                      style={{
                        padding: '12px 16px',
                        background: 'rgba(255,255,255,0.02)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '12px',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, color: 'var(--text)' }}>
                          {st.fornecedorNome} — <span style={{ color: 'var(--primary)' }}>{st.descricaoServico}</span>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          Custo: <strong style={{ color: '#cbd5e1' }}>R$ {Number(st.valorCusto).toFixed(2)}</strong> | Cobrado do Cliente: <strong style={{ color: '#34d399' }}>R$ {Number(st.valorCobradoCliente).toFixed(2)}</strong>
                          {st.dataRetornoPrevista && ` | Previsão: ${new Date(st.dataRetornoPrevista).toLocaleDateString('pt-BR')}`}
                        </div>
                      </div>

                      <span
                        className={`badge ${
                          st.status === 'RECEBIDO' ? 'badge-green' : st.status === 'ENVIADO' ? 'badge-blue' : 'badge-amber'
                        }`}
                      >
                        {st.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Formulário Novo Envio para Terceiro */}
              <form onSubmit={handleCadastrarServicoTerceiro} style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: 'rgba(255,255,255,0.01)', padding: '16px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  Registrar Novo Envio Externo (Ex: Retífica, Torneiro, Reparo de Módulo)
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Fornecedor / Parceiro *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Retífica ABC de Motores"
                      value={tercFornecedor}
                      onChange={(e) => setTercFornecedor(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)', color: 'inherit' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Serviço Solicitado *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Plainamento e brunimento de bloco"
                      value={tercDescricao}
                      onChange={(e) => setTercDescricao(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)', color: 'inherit' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Custo do Fornecedor (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={tercCusto}
                      onChange={(e) => setTercCusto(Number(e.target.value))}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)', color: 'inherit' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Valor Cobrado do Cliente (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={tercCobrado}
                      onChange={(e) => setTercCobrado(Number(e.target.value))}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)', color: 'inherit' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                  <button type="submit" disabled={salvandoTerc} className="btn btn-primary" style={{ padding: '8px 16px', fontSize: '0.84rem' }}>
                    <Plus size={14} /> {salvandoTerc ? 'Enviando...' : 'Cadastrar Serviço de Terceiro'}
                  </button>
                </div>
              </form>
            </div>

            {/* Seção 2: Gestão de Garantia e Retorno de Atendimento (HU-023) */}
            <div className="glass-panel" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--accent-amber)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShieldAlert size={18} /> Avaliação de Garantia & Retorno do Veículo (HU-023)
                </h4>
                <span className="badge badge-purple">
                  {garantiasOrigem.length} garantia(s) registrada(s)
                </span>
              </div>

              {/* Lista de Garantias Já Registradas */}
              {garantiasOrigem.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
                  {garantiasOrigem.map((g) => (
                    <div
                      key={g.id}
                      style={{
                        padding: '14px',
                        background: 'rgba(255,255,255,0.02)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 700, color: 'var(--accent-amber)' }}>{g.codigoFormatado}</span>
                        <span
                          className={`badge ${
                            g.decisao === 'COBERTA_TOTAL' ? 'badge-green' : g.decisao === 'COBERTA_PARCIAL' ? 'badge-amber' : 'badge-red'
                          }`}
                        >
                          {g.decisao}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text)' }}>
                        <strong>Reclamação do Cliente:</strong> {g.reclamacaoCliente}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        <strong>Parecer Técnico:</strong> {g.parecerTecnico}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--primary)', marginTop: '2px' }}>
                        {g.atendimentoGarantia?.codigoFormatado ? (
                          <span>✓ Novo Atendimento Aberto em Garantia: <strong>{g.atendimentoGarantia.codigoFormatado}</strong></span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>Garantia Recusada (Sem abertura de atendimento em cortesia)</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Formulário de Acionamento de Garantia */}
              {statusAtual === 'ENTREGUE' ? (
                <form onSubmit={handleRegistrarGarantia} style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: 'rgba(255,255,255,0.01)', padding: '16px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--accent-amber)' }}>
                    Acionar Formalização de Garantia para este Veículo Entregue
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Reclamação do Cliente (Sintoma relatado) *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Barulho na frenagem após troca das pastilhas há 15 dias"
                      value={garReclamacao}
                      onChange={(e) => setGarReclamacao(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)', color: 'inherit' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Parecer Técnico da Análise Inicial *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Constatada folga na presilha de assentamento"
                      value={garParecer}
                      onChange={(e) => setGarParecer(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)', color: 'inherit' }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
                    <div>
                      <label className="input-label">Decisão de Cobertura *</label>
                      <select
                        value={garDecisao}
                        onChange={(e) => setGarDecisao(e.target.value as any)}
                        className="input-field"
                      >
                        <option value="COBERTA_TOTAL">COBERTA_TOTAL (100% Cortesia da Oficina)</option>
                        <option value="COBERTA_PARCIAL">COBERTA_PARCIAL (Peça em Garantia)</option>
                        <option value="RECUSADA">RECUSADA (Mau Uso / Fora do Prazo)</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Justificativa Formal da Decisão *</label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Reparo realizado dentro dos 90 dias legais do CDC"
                        value={garJustificativa}
                        onChange={(e) => setGarJustificativa(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)', color: 'inherit' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Itens Cobertos (separados por vírgula)</label>
                    <input
                      type="text"
                      placeholder="Ex: Jogo de pastilhas, Mão de obra de ajuste"
                      value={garItensStr}
                      onChange={(e) => setGarItensStr(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.03)', color: 'inherit' }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
                    <button type="submit" disabled={salvandoGar} className="btn btn-primary" style={{ padding: '8px 20px', background: 'var(--accent-amber)' }}>
                      <ShieldCheck size={16} /> {salvandoGar ? 'Formalizando...' : 'Formalizar Decisão de Garantia'}
                    </button>
                  </div>
                </form>
              ) : (
                <div style={{ padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: 'var(--radius-sm)', fontSize: '0.84rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                  ℹ️ O acionamento formal de garantia fica habilitado após a finalização e liberação do atendimento como <strong>ENTREGUE</strong>.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal Calculadora de Maquininha & PIX */}
      {modalCalculadora && cobranca && (
        <ModalCalculadoraMaquininha
          valorBase={cobranca.saldoDevedor}
          onClose={() => setModalCalculadora(false)}
          onAplicarValorFinal={(valorCalc, parcelas, _taxa, detalhe) => {
            setRecValor(valorCalc);
            if (parcelas > 1) {
              setRecMeio('CARTAO_CREDITO');
            }
            setRecDetalhes(detalhe);
            setSucessoMsg(
              `Valor ajustado para ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valorCalc)} (${detalhe}).`
            );
          }}
        />
      )}

      {/* Lightbox de Ampliação de Foto */}
      {fotoZoom && (
        <div
          onClick={() => setFotoZoom(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.9)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '90vw',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              alignItems: 'center',
            }}
          >
            <img
              src={fotoZoom.url}
              alt={fotoZoom.legenda || fotoZoom.etapa}
              style={{ maxWidth: '88vw', maxHeight: '78vh', borderRadius: '8px', objectFit: 'contain' }}
            />
            <div style={{ color: '#fff', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span className="badge badge-blue">{fotoZoom.etapa}</span>
              <span>{fotoZoom.legenda || 'Registro fotográfico'}</span>
              <button type="button" onClick={() => setFotoZoom(null)} className="btn btn-secondary" style={{ padding: '4px 10px' }}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
