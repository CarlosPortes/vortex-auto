export interface UserTenantContext {
  empresaId: string;
  unidadeId: string;
  usuarioId: string;
  vinculoId: string;
  perfis: string[];
  permissoes: string[];
  nomeUsuario: string;
  emailUsuario: string;
  razaoSocialEmpresa: string;
  logoUrl?: string | null;
  superAdmin?: boolean;
  planoAssinatura?: PlanoSistema;
  comFotos?: boolean;
}

export interface OficinaAdminSaaS {
  id: string;
  razaoSocial: string;
  nomeFantasia: string;
  cnpj: string;
  telefone: string;
  cidade: string;
  uf: string;
  logoUrl?: string | null;
  planoAssinatura: PlanoSistema;
  comFotos: boolean;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
  unidadePrincipalId: string | null;
  unidadePrincipalNome: string;
  responsavel?: {
    id: string;
    nome: string;
    email: string;
  } | null;
  metricas: {
    clientes: number;
    veiculos: number;
    atendimentos: number;
    ordensServico: number;
    produtos: number;
    usuarios: number;
  };
}

export interface Colaborador {
  vinculoId: string;
  usuarioId: string;
  nome: string;
  email: string;
  ativo: boolean;
  alcadaDesconto: number;
  percentualComissao?: number;
  perfis: Array<{ codigo: string; nome: string }>;
  dataEntrada: string;
}

export interface RegistroAuditoria {
  id: string;
  empresaId: string;
  unidadeId?: string | null;
  usuarioId?: string | null;
  operacao: string;
  entidade: string;
  entidadeId?: string | null;
  detalhes?: any;
  ipOrigem?: string;
  userAgent?: string;
  correlacaoId?: string;
  criadoEm: string;
  usuario?: {
    id: string;
    nome: string;
    email: string;
  } | null;
}

export interface Cliente {
  id: string;
  tipo: string;
  nomeRazao: string;
  apelidoFantasia?: string | null;
  cpfCnpj: string;
  telefone: string;
  email?: string | null;
  cidade?: string | null;
  uf?: string | null;
  veiculosCount?: number;
  veiculos?: Array<{
    vinculoId: string;
    veiculoId: string;
    placa: string;
    modelo: string;
    categoria: string;
    papel: string;
  }>;
}

export interface CategoriaVeiculo {
  id: string;
  codigo: string;
  nome: string;
}

export interface Veiculo {
  id: string;
  placa: string;
  chassi?: string | null;
  marca: string;
  modelo: string;
  anoFabricacao?: number | null;
  anoModelo?: number | null;
  cor?: string | null;
  combustivel?: string | null;
  categoria: string;
  categoriaCodigo: string;
  proprietario?: {
    id: string;
    nome: string;
    telefone: string;
  } | null;
}

export interface MedicaoVeiculo {
  id: string;
  quilometragem: number;
  nivelCombustivel: string;
  pertencesDeixados?: string | null;
  avariasPrevias?: string | null;
  temEstepe: boolean;
  temMacaco: boolean;
  temChaveRoda: boolean;
  temManualChaveReserva: boolean;
}

export interface Atendimento {
  id: string;
  numeroSequencial: number;
  codigoFormatado: string;
  status: string;
  queixaPrincipal: string;
  dataEntrada: string;
  previsaoEntrega?: string | null;
  assinaturaEntradaBase64?: string | null;
  cliente: Cliente;
  veiculo: Veiculo;
  usuarioAbertura?: { id: string; nome: string; email?: string } | null;
  medicao?: MedicaoVeiculo | null;
  cobranca?: Cobranca | null;
  entrega?: EntregaVeiculo | null;
  ordemServico?: { id: string; codigoFormatado: string; status: string } | null;
  fotosCount?: number;
  fotos?: FotoEtapaOS[];
  garantiasOrigem?: GarantiaAtendimento[];
  garantiaGerada?: GarantiaAtendimento | null;
  servicosTerceiros?: ServicoTerceiro[];
}

// -------------------------------------------------------------
// ENT-003: Tipos de Diagnóstico e Orçamento
// -------------------------------------------------------------
export interface Diagnostico {
  id: string;
  atendimentoId: string;
  relatoTecnico: string;
  constatacoes: string;
  causaRaiz?: string | null;
  conclusao: string;
  procedimentoRecomendado?: string | null;
  criadoEm: string;
  responsavelTecnico?: { id: string; nome: string; email?: string } | null;
}

export interface ItemOrcamento {
  id: string;
  versaoOrcamentoId: string;
  tipo: 'PECA' | 'SERVICO';
  descricao: string;
  quantidade: number;
  unidadeMedida: string;
  valorUnitario: number;
  valorDesconto: number;
  valorTotal: number;
  decisao: 'PENDENTE' | 'APROVADO' | 'RECUSADO' | 'RETIRADO';
  justificativaDecisao?: string | null;
}

export interface DecisaoComercial {
  id: string;
  versaoOrcamentoId: string;
  canal: string;
  autorizadorNome: string;
  documentoAutorizador?: string | null;
  evidenciaTexto?: string | null;
  dataDecisao: string;
  usuarioRegistrador?: { id: string; nome: string } | null;
}

export interface ParcelaPagamentoOrcamento {
  numero: number;
  dataVencimento: string;
  valor: number;
}

export interface VersaoOrcamento {
  id: string;
  orcamentoId: string;
  numeroVersao: number;
  status: string; // RASCUNHO, APRESENTADA, APROVADA_PARCIAL, APROVADA_TOTAL, RECUSADA
  validadeDias: number;
  apresentadaEm?: string | null;
  observacoesComerciais?: string | null;
  descontoServicosTipo?: 'VALOR' | 'PERCENTUAL' | string;
  descontoServicosValor?: number;
  descontoPecasTipo?: 'VALOR' | 'PERCENTUAL' | string;
  descontoPecasValor?: number;
  formaPagamento?: string | null;
  numeroParcelas?: number;
  parcelasPagamento?: ParcelaPagamentoOrcamento[] | null;
  valorTotalPecas: number;
  valorTotalServicos: number;
  valorDescontoGeral: number;
  valorTotalFinal: number;
  criadoEm: string;
  itens: ItemOrcamento[];
  decisoes?: DecisaoComercial[];
}

// -------------------------------------------------------------
// ENT-004: Tipos de Estoque e Execução Técnica (OS)
// -------------------------------------------------------------
export interface Produto {
  id: string;
  codigo: string;
  codigoBarras?: string | null;
  descricao: string;
  marca?: string | null;
  modelo?: string | null;
  categoria?: string | null;
  codigoOriginal?: string | null;
  aplicacoes?: string | null;
  especificacoes?: string | null;
  lote?: string | null;
  dataValidade?: string | null;
  statusValidade?: 'VENCIDO' | 'ALERTA' | 'VALIDO' | 'NAO_APLICA';
  diasParaVencer?: number | null;
  localizacao?: string | null;
  fotoUrl?: string | null;
  unidadeMedida: string;
  precoCusto: number;
  custoMedio?: number;
  ultimoPrecoCompra?: number | null;
  ultimoPrecoVenda?: number | null;
  precoVenda: number;
  saldoFisico: number;
  saldoReservado: number;
  saldoDisponivel: number;
  estoqueMinimo: number;
  abaixoMinimo: boolean;
  ativo: boolean;
  criadoEm: string;
}

export interface MovimentoEstoque {
  id: string;
  tipo: string;
  quantidade: number;
  saldoFisicoAnterior: number;
  saldoFisicoNovo: number;
  saldoReservadoAnterior: number;
  saldoReservadoNovo: number;
  origemDocumento?: string | null;
  motivo?: string | null;
  usuarioNome: string;
  criadoEm: string;
}

export interface AtividadeOS {
  id: string;
  itemOrcamentoId?: string | null;
  descricao: string;
  status: string; // PENDENTE, EM_EXECUCAO, PAUSADA, CONCLUIDA, CANCELADA
  tempoEstimadoMinutos: number;
  tempoRealizadoMinutos: number;
  mecanico?: { id: string; nome: string } | null;
  motivoPausa?: string | null;
  iniciadoEm?: string | null;
  concluidoEm?: string | null;
}

export interface OrdemServico {
  id: string;
  numeroOS: number;
  codigoFormatado: string;
  status: string; // PLANEJADA, EM_ANDAMENTO, PAUSADA, CONCLUIDA, CANCELADA
  dataInicio?: string | null;
  dataConclusao?: string | null;
  observacoesTecnicas?: string | null;
  mecanicoResponsavel?: string | null;
  atendimento: {
    id: string;
    codigoFormatado: string;
    status: string;
    queixaPrincipal: string;
    cliente: { id: string; nomeRazao: string; telefone: string };
    veiculo: { id: string; placa: string; modelo: string; marca: string };
    cobranca?: {
      id: string;
      codigoFormatado: string;
      status: string;
      valorLiquido: number;
      valorRecebido: number;
    } | null;
  };
  orcamentoResumo?: {
    valorTotalPecas: number;
    valorTotalServicos: number;
    valorTotalFinal: number;
    itens: Array<{
      id: string;
      tipo: 'SERVICO' | 'PECA';
      descricao: string;
      quantidade: number;
      valorUnitario: number;
      valorTotal: number;
    }>;
  } | null;
  progresso: {
    totalAtividades: number;
    concluidas: number;
    progressoPercent: number;
  };
  atividades: AtividadeOS[];
  fotos?: FotoEtapaOS[];
  criadoEm: string;
}

// -------------------------------------------------------------
// ENT-005: Tipos de Inspeção, Financeiro e Entrega
// -------------------------------------------------------------
export interface InspecaoQualidade {
  id: string;
  atendimentoId: string;
  resultado: string; // APROVADO_TOTAL, APROVADO_COM_RESSALVA, REPROVADO
  constatacoes: string;
  itensInspecionados: string[];
  quilometragemTeste?: number | null;
  criadoEm: string;
  inspetor?: { id: string; nome: string; email?: string } | null;
}

export interface ParcelaCobranca {
  id: string;
  numeroParcela: number;
  valor: number;
  valorPago: number;
  saldoDevedor: number;
  dataVencimento: string;
  status: string; // PENDENTE, PAGA, VENCIDA, CANCELADA
}

export interface Recebimento {
  id: string;
  codigoFormatado: string;
  valor: number;
  meioPagamento: string;
  detalhes?: string | null;
  dataHoraRecebimento: string;
  usuarioNome?: string;
}

export interface Cobranca {
  id: string;
  codigoFormatado: string;
  status: string; // PENDENTE, PARCIALMENTE_LIQUIDADA, LIQUIDADA, CANCELADA
  valorTotal: number;
  valorDesconto: number;
  valorLiquido: number;
  valorRecebido: number;
  saldoDevedor: number;
  observacoes?: string | null;
  criadoEm: string;
  totalParcelas?: number;
  parcelasPagas?: number;
  atendimento?: {
    id: string;
    codigoFormatado: string;
    status: string;
    cliente: { id: string; nomeRazao: string; cpfCnpj?: string; telefone: string };
    veiculo: { id: string; placa: string; modelo: string; marca: string };
  };
  parcelas?: ParcelaCobranca[];
  recebimentos?: Recebimento[];
}

export interface EntregaVeiculo {
  id: string;
  atendimentoId: string;
  condicaoDevolucao: string;
  nomeRecebedor: string;
  documentoRecebedor?: string | null;
  quilometragemSaida: number;
  liberadaComDebito: boolean;
  motivoLiberacaoComDebito?: string | null;
  observacoes?: string | null;
  assinaturaEntregaBase64?: string | null;
  dataHoraEntrega: string;
  usuarioEntrega?: { id: string; nome: string; email?: string } | null;
}

export interface DespesaPagar {
  id: string;
  codigoFormatado: string;
  descricao: string;
  categoria: string;
  fornecedorNome?: string | null;
  valor: number;
  dataVencimento: string;
  dataPagamento?: string | null;
  status: 'PENDENTE' | 'PAGA' | 'ATRASADA' | 'CANCELADA' | string;
  meioPagamento?: string | null;
  recorrente: boolean;
  observacoes?: string | null;
  usuarioNome?: string;
  criadoEm: string;
}

export interface FluxoCaixaData {
  resumo: {
    totalEntradasRealizadas: number;
    totalRecebidoOS: number;
    totalVendasBalcao: number;
    totalSaidasPagas: number;
    saldoCaixaReal: number;
    totalAReceber: number;
    totalAPagar: number;
    saldoProjetado: number;
  };
  despesasPorCategoria: Array<{ categoria: string; valor: number }>;
  movimentacoes: Array<{
    id: string;
    tipo: 'ENTRADA' | 'SAIDA';
    origem: string;
    codigo: string;
    descricao: string;
    categoria: string;
    meioPagamento: string;
    valor: number;
    data: string;
  }>;
}

export interface ComissaoColaborador {
  usuarioId: string;
  nome: string;
  email: string;
  perfis: string[];
  percentualComissao: number;
  qtdOS: number;
  baseServicos: number;
  valorComissao: number;
  itens: Array<{
    osCodigo: string;
    atendimentoCodigo: string;
    cliente: string;
    veiculo: string;
    dataConclusao?: string | null;
    baseCalculo: number;
    comissaoGerada: number;
    statusFinanceiro: string;
  }>;
}

// -------------------------------------------------------------
// ENT-006: Garantias, Terceiros e Relatórios
// -------------------------------------------------------------
export interface GarantiaAtendimento {
  id: string;
  codigoFormatado: string;
  numeroSequencial: number;
  reclamacaoCliente: string;
  parecerTecnico: string;
  decisao: 'COBERTA_TOTAL' | 'COBERTA_PARCIAL' | 'RECUSADA';
  justificativaDecisao: string;
  itensCobertos: string[];
  dataDecisao: string;
  usuarioDecisao?: { id: string; nome: string; email?: string } | null;
  atendimentoOrigem?: {
    id: string;
    codigoFormatado: string;
    dataEntrada: string;
    cliente: { id: string; nomeRazao: string; telefone: string };
    veiculo: { id: string; placa: string; modelo: string; marca: string };
  };
  atendimentoGarantia?: {
    id: string;
    codigoFormatado: string;
    status: string;
    ordemServico?: { id: string; codigoFormatado: string; status: string } | null;
  } | null;
  criadoEm: string;
}

export interface ServicoTerceiro {
  id: string;
  atendimentoId: string;
  fornecedorNome: string;
  descricaoServico: string;
  valorCusto: number;
  valorCobradoCliente: number;
  status: 'ENVIADO' | 'EM_EXECUCAO' | 'RECEBIDO' | 'CANCELADO';
  dataEnvio: string;
  dataRetornoPrevista?: string | null;
  dataRecebimento?: string | null;
  observacoes?: string | null;
  observacoesRetorno?: string | null;
  atendimento?: {
    id: string;
    codigoFormatado: string;
    cliente?: { id: string; nomeRazao: string };
    veiculo?: { id: string; placa: string; modelo: string };
  };
}

export interface ResumoRelatorio {
  financeiro: {
    faturamentoTotalRealizado: number;
    totalSaldoPendente: number;
    ticketMedio: number;
    totalRecebimentos: number;
  };
  dre?: {
    faturamentoBruto: number;
    cmvTotal: number;
    custosTerceiros: number;
    lucroBruto: number;
    margemBrutaPercentual: number;
  };
  atendimentos: {
    total: number;
    entregues: number;
    porStatus: Array<{ status: string; total: number }>;
  };
  ordensServico: {
    total: number;
    concluidas: number;
    emAndamento: number;
    taxaConclusaoPercent: number;
  };
  servicosTerceiros: {
    total: number;
    totalCusto: number;
    totalCobrado: number;
    margemBruta: number;
  };
  estoque: {
    totalItensCadastrados: number;
    itensEstoqueCritico: number;
    itensValidadeVencida?: number;
    itensValidadeAlerta?: number;
    valorTotalEstoqueCusto: number;
    valorTotalEstoqueVenda: number;
    radarValidades?: Array<{
      id: string;
      codigo: string;
      descricao: string;
      marca: string;
      lote: string;
      dataValidade: string;
      diasParaVencer: number;
      saldoFisico: number;
      status: 'VENCIDO' | 'ALERTA';
    }>;
  };
  garantias: {
    total: number;
    cobertas: number;
    recusadas: number;
  };
}

// -------------------------------------------------------------
// Tipos de Compras, NF-e e MRP
// -------------------------------------------------------------
export interface ItemCompra {
  id: string;
  compraId: string;
  produtoId: string;
  quantidade: number;
  precoUnitario: number;
  subtotal: number;
  produto: {
    id: string;
    codigo: string;
    descricao: string;
    unidadeMedida: string;
    fotoUrl?: string | null;
    localizacao?: string | null;
    custoMedio?: number;
    ultimoPrecoCompra?: number | null;
  };
}

export interface Compra {
  id: string;
  numeroNota?: string | null;
  serie?: string | null;
  chaveAcesso?: string | null;
  fornecedorNome: string;
  fornecedorCnpj?: string | null;
  status: 'COTACAO' | 'PEDIDO_CONFIRMADO' | 'RECEBIDO' | 'CANCELADO';
  dataEmissao?: string | null;
  dataRecebimento?: string | null;
  valorTotal: number;
  observacoes?: string | null;
  criadoEm: string;
  usuario: { id: string; nome: string; email?: string };
  itens: ItemCompra[];
}

export interface DemandaOSInfo {
  osId: string;
  osCodigo: string;
  veiculo: string;
  cliente: string;
  quantidadeNecessaria: number;
}

export interface ItemSugestaoMRP {
  produtoId: string;
  codigo: string;
  descricao: string;
  fotoUrl?: string | null;
  localizacao?: string | null;
  saldoFisico: number;
  saldoReservado: number;
  saldoDisponivel: number;
  estoqueMinimo: number;
  demandaOS: number;
  necessidadeLiquida: number;
  custoMedio: number;
  ultimoPrecoCompra: number;
  ultimoPrecoVenda: number;
  precoCustoAtual: number;
  custoTotalEstimado: number;
  criticidade: 'CRITICO' | 'REPOSICAO' | 'ESTAVEL';
  motivoUrgencia: string;
  ordensRelacionadas: DemandaOSInfo[];
}

export interface ResumoMRP {
  totalItensCriticos: number;
  totalItensReposicao: number;
  totalPecasNecessarias: number;
  custoTotalSugerido: number;
  itens: ItemSugestaoMRP[];
}

// -------------------------------------------------------------
// Tipos do Módulo Dedicado de Vendas Balcão
// -------------------------------------------------------------
export interface ItemVendaBalcao {
  id: string;
  vendaId: string;
  produtoId: string;
  quantidade: number;
  precoUnitario: number;
  custoUnitario: number;
  subtotal: number;
  produto: {
    id: string;
    codigo: string;
    descricao: string;
    unidadeMedida: string;
    fotoUrl?: string | null;
    localizacao?: string | null;
  };
}

export interface VendaBalcao {
  id: string;
  codigoVenda: string;
  numeroSequencial: number;
  clienteNome: string;
  clienteDocumento?: string | null;
  clienteTelefone?: string | null;
  formaPagamento: 'PIX' | 'CARTAO_DEBITO' | 'CARTAO_CREDITO' | 'DINHEIRO';
  subtotal: number;
  desconto: number;
  valorTotal: number;
  status: 'CONCLUIDA' | 'CANCELADA';
  observacoes?: string | null;
  criadoEm: string;
  usuario: { id: string; nome: string };
  itens: ItemVendaBalcao[];
  empresa?: {
    razaoSocial: string;
    nomeFantasia?: string | null;
    cnpj: string;
    telefone: string;
    cidade: string;
    uf: string;
  };
}
export type PlanoSistema = 'BASICO' | 'INTERMEDIARIO' | 'AVANCADO';

export interface ItemOSAvulso {
  id: string;
  tipo: 'SERVICO' | 'PECA';
  codigoServico?: string;
  descricao: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
}

export interface ServicoCatalogo {
  id: string;
  codigo: string;
  nome: string;
  categoria: 'SOLDA_SERRALHERIA' | 'FERRAMENTAS_BANCADA' | 'MECANICA_GERAL' | 'FREIOS_SUSPENSAO' | 'ELETRICA_DIAGNOSTICO' | 'OUTROS';
  valorSugerido: number;
  tempoEstimadoMinutos: number;
  descricaoPadrao?: string;
}

export interface FotoEtapaOS {
  id: string;
  etapa: 'RECEPCAO' | 'DIAGNOSTICO' | 'ANTES' | 'DURANTE' | 'DEPOIS' | 'INSPECAO' | 'ENTREGA' | string;
  legenda: string;
  url: string;
  dataHora: string;
}
