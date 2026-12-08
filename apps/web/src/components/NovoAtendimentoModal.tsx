import React, { useState, useEffect } from 'react';
import {
  X,
  Car,
  User,
  ClipboardList,
  Gauge,
  Fuel,
  CheckSquare,
  AlertCircle,
  Check,
  Camera,
  UploadCloud,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '../api';
import { Cliente, Veiculo, ServicoCatalogo } from '../types';
import { obterCatalogoServicos, salvarCatalogoServicos } from './CatalogoServicosModal';
import { AssinaturaDigitalPad } from './AssinaturaDigitalPad';

interface NovoAtendimentoModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export const NovoAtendimentoModal: React.FC<NovoAtendimentoModalProps> = ({ onClose, onSuccess }) => {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [veiculos, setVeiculos] = useState<Veiculo[]>([]);
  const [loadingListas, setLoadingListas] = useState(true);

  // Modalidade de Atendimento: Veículo Automotivo vs Ferramenta / Solda / Bancada
  const [modalidadeObjeto, setModalidadeObjeto] = useState<'VEICULO' | 'BANCADA'>('VEICULO');
  const [objetoBancadaNome, setObjetoBancadaNome] = useState('');
  const [objetoBancadaTipo] = useState('Ferramenta de Trabalho (Rastelo, Foice, Enxada)');
  const [catalogoServicos, setCatalogoServicos] = useState<ServicoCatalogo[]>(() => obterCatalogoServicos());
  const [servicoCatalogoId, setServicoCatalogoId] = useState<string>('');
  const [valorServicoInicial, setValorServicoInicial] = useState<number>(45);
  const [gerarOSImediata, setGerarOSImediata] = useState<boolean>(false);

  // Form Fields
  const [clienteId, setClienteId] = useState('');
  const [veiculoId, setVeiculoId] = useState('');
  const [queixaPrincipal, setQueixaPrincipal] = useState('');
  const [previsaoEntrega, setPrevisaoEntrega] = useState('');
  const [quilometragem, setQuilometragem] = useState<number>(0);
  const [nivelCombustivel, setNivelCombustivel] = useState('MEIO');
  const [pertencesDeixados, setPertencesDeixados] = useState('');
  const [avariasPrevias, setAvariasPrevias] = useState('');

  // Modais de Cadastro Rápido (Recepção Ágil)
  const [showModalNovoCliente, setShowModalNovoCliente] = useState(false);
  const [novoCliNome, setNovoCliNome] = useState('');
  const [novoCliTelefone, setNovoCliTelefone] = useState('');
  const [novoCliCpfCnpj, setNovoCliCpfCnpj] = useState('');
  const [novoCliEmail, setNovoCliEmail] = useState('');
  const [salvandoNovoCli, setSalvandoNovoCli] = useState(false);

  const [showModalNovoVeiculo, setShowModalNovoVeiculo] = useState(false);
  const [novoVeiPlaca, setNovoVeiPlaca] = useState('');
  const [novoVeiMarca, setNovoVeiMarca] = useState('');
  const [novoVeiModelo, setNovoVeiModelo] = useState('');
  const [novoVeiAno, setNovoVeiAno] = useState(2022);
  const [novoVeiCor, setNovoVeiCor] = useState('Prata');
  const [salvandoNovoVei, setSalvandoNovoVei] = useState(false);

  // Busca rápida de placa + Preenchimento Tabela FIPE
  const [buscaPlaca, setBuscaPlaca] = useState('');
  const [consultandoPlaca, setConsultandoPlaca] = useState(false);
  const [statusPlacaMsg, setStatusPlacaMsg] = useState<string | null>(null);
  const [fipeTipo, setFipeTipo] = useState<'carros' | 'motos' | 'caminhoes'>('carros');
  const [fipeMarcas, setFipeMarcas] = useState<Array<{ codigo: string; nome: string }>>([]);
  const [fipeModelos, setFipeModelos] = useState<Array<{ codigo: number; nome: string }>>([]);
  const [fipeAnos, setFipeAnos] = useState<Array<{ codigo: string; nome: string }>>([]);
  const [fipeMarcaId, setFipeMarcaId] = useState('');
  const [fipeModeloId, setFipeModeloId] = useState('');
  const [carregandoFipe, setCarregandoFipe] = useState(false);

  // Assinatura digital do cliente no check-in
  const [assinaturaEntrada, setAssinaturaEntrada] = useState<string | null>(null);

  // Fotos de Entrada / Vistoria (Disponível em todos os planos — salvo diretamente no PostgreSQL)
  const [fotosVistoria, setFotosVistoria] = useState<{ id: string; label: string; url: string }[]>([]);
  const [legendaFotoEntrada, setLegendaFotoEntrada] = useState('');

  const handleUploadFotoEntrada = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file, idx) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFotosVistoria((prev) => [
          ...prev,
          {
            id: `${Date.now()}-${idx}`,
            label:
              legendaFotoEntrada.trim() ||
              (modalidadeObjeto === 'BANCADA' ? 'Foto de Entrada da Ferramenta/Peça' : `Vistoria de Entrada #${prev.length + 1}`),
            url: reader.result as string,
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    setLegendaFotoEntrada('');
    e.target.value = '';
  };

  const handleRemoverFotoEntrada = (id: string) => {
    setFotosVistoria((prev) => prev.filter((f) => f.id !== id));
  };

  // Checklist
  const [temEstepe, setTemEstepe] = useState(true);
  const [temMacaco, setTemMacaco] = useState(true);
  const [temChaveRoda, setTemChaveRoda] = useState(true);
  const [temManualChaveReserva, setTemManualChaveReserva] = useState(false);

  const [loadingSubmit, setLoadingSubmit] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    carregarDados();
  }, []);

  const carregarDados = async () => {
    setLoadingListas(true);
    const [resCli, resVei, resCat] = await Promise.all([
      apiRequest<Cliente[]>('/clientes'),
      apiRequest<Veiculo[]>('/veiculos'),
      apiRequest<ServicoCatalogo[]>('/os/catalogo-servicos'),
    ]);

    if (resCli.sucesso && resCli.dados) {
      setClientes(resCli.dados);
      if (resCli.dados.length > 0) {
        setClienteId(resCli.dados[0].id);
      }
    }

    if (resVei.sucesso && resVei.dados) {
      setVeiculos(resVei.dados);
      if (resVei.dados.length > 0) {
        setVeiculoId(resVei.dados[0].id);
      }
    }

    if (resCat.sucesso && Array.isArray(resCat.dados) && resCat.dados.length > 0) {
      setCatalogoServicos(resCat.dados);
      salvarCatalogoServicos(resCat.dados);
    }
    setLoadingListas(false);
  };

  const handleCriarClienteRapido = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoCliNome.trim() || !novoCliTelefone.trim()) return;
    setSalvandoNovoCli(true);
    setErrorMsg('');

    const res = await apiRequest<Cliente>('/clientes', {
      method: 'POST',
      body: JSON.stringify({
        tipo: 'FISICA',
        nomeRazao: novoCliNome.trim(),
        telefone: novoCliTelefone.trim(),
        cpfCnpj: novoCliCpfCnpj.trim() || '00000000000',
        email: novoCliEmail.trim() || undefined,
        cidade: 'São Paulo',
        uf: 'SP',
      }),
    });

    setSalvandoNovoCli(false);
    if (res.sucesso && res.dados) {
      const novo = res.dados;
      setClientes((prev) => [novo, ...prev]);
      setClienteId(novo.id);
      setShowModalNovoCliente(false);
      setNovoCliNome('');
      setNovoCliTelefone('');
      setNovoCliCpfCnpj('');
      setNovoCliEmail('');
    } else {
      setErrorMsg(res.mensagem || 'Falha ao cadastrar cliente rápido');
    }
  };

  const carregarMarcasFipe = async (tipo: 'carros' | 'motos' | 'caminhoes') => {
    setCarregandoFipe(true);
    setFipeMarcas([]);
    setFipeModelos([]);
    setFipeAnos([]);
    setFipeMarcaId('');
    setFipeModeloId('');
    const res = await apiRequest<Array<{ codigo: string; nome: string }>>(`/veiculos/fipe/${tipo}/marcas`);
    if (res.sucesso && Array.isArray(res.dados)) {
      setFipeMarcas(res.dados);
    }
    setCarregandoFipe(false);
  };

  const handleSelecionarMarcaFipe = async (marcaId: string) => {
    setFipeMarcaId(marcaId);
    setFipeModelos([]);
    setFipeAnos([]);
    setFipeModeloId('');
    const marca = fipeMarcas.find((m) => m.codigo === marcaId);
    if (marca) setNovoVeiMarca(marca.nome);
    if (!marcaId) return;

    setCarregandoFipe(true);
    const res = await apiRequest<Array<{ codigo: number; nome: string }>>(
      `/veiculos/fipe/${fipeTipo}/marcas/${marcaId}/modelos`
    );
    if (res.sucesso && Array.isArray(res.dados)) {
      setFipeModelos(res.dados);
    }
    setCarregandoFipe(false);
  };

  const handleSelecionarModeloFipe = async (modeloId: string) => {
    setFipeModeloId(modeloId);
    setFipeAnos([]);
    const modelo = fipeModelos.find((m) => String(m.codigo) === modeloId);
    if (modelo) setNovoVeiModelo(modelo.nome);
    if (!modeloId || !fipeMarcaId) return;

    setCarregandoFipe(true);
    const res = await apiRequest<Array<{ codigo: string; nome: string }>>(
      `/veiculos/fipe/${fipeTipo}/marcas/${fipeMarcaId}/modelos/${modeloId}/anos`
    );
    if (res.sucesso && Array.isArray(res.dados)) {
      setFipeAnos(res.dados);
    }
    setCarregandoFipe(false);
  };

  const handleConsultarPlaca = async () => {
    const limpa = buscaPlaca.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (limpa.length < 7) {
      setStatusPlacaMsg('Digite os 7 caracteres da placa (ex: BRA2E19 ou ABC1234).');
      return;
    }
    setConsultandoPlaca(true);
    setStatusPlacaMsg(null);
    const res = await apiRequest<any>(`/veiculos/consultar-placa/${limpa}`);
    setConsultandoPlaca(false);

    if (res.sucesso && (res as any).encontradoLocal && res.dados) {
      const v = res.dados;
      setVeiculoId(v.id);
      if (v.proprietario?.id) {
        setClienteId(v.proprietario.id);
      }
      if (v.ultimaQuilometragem > 0 && quilometragem === 0) {
        setQuilometragem(v.ultimaQuilometragem);
      }
      setStatusPlacaMsg(
        `✅ Veículo encontrado: ${v.marca} ${v.modelo} (${v.placa})${v.proprietario ? ` — Cliente: ${v.proprietario.nomeRazao}` : ''}.`
      );
    } else {
      const padrao = (res as any).padraoPlaca;
      if (padrao === 'INVALIDO') {
        setStatusPlacaMsg('⚠️ Formato de placa inválido. Use padrão antigo (ABC1234) ou Mercosul (ABC1D23).');
      } else {
        setStatusPlacaMsg(`Placa ${limpa} (${padrao}) não cadastrada ainda. Clique em "+ Novo Veículo" para cadastrar com Tabela FIPE.`);
        setNovoVeiPlaca(limpa);
        if (clienteId) {
          setShowModalNovoVeiculo(true);
          carregarMarcasFipe(fipeTipo);
        }
      }
    }
  };

  const handleCriarVeiculoRapido = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoVeiPlaca.trim() || !novoVeiModelo.trim()) return;
    if (!clienteId) {
      setErrorMsg('Selecione ou cadastre o cliente antes de cadastrar o veículo.');
      return;
    }
    setSalvandoNovoVei(true);
    setErrorMsg('');

    const res = await apiRequest<Veiculo>('/veiculos', {
      method: 'POST',
      body: JSON.stringify({
        clienteId,
        placa: novoVeiPlaca.trim().toUpperCase(),
        marca: novoVeiMarca.trim() || 'Multimarcas',
        modelo: novoVeiModelo.trim(),
        anoFabricacao: Number(novoVeiAno) || 2022,
        anoModelo: Number(novoVeiAno) || 2022,
        cor: novoVeiCor.trim() || 'Prata',
        combustivel: 'FLEX',
        categoriaCodigo: 'PASSEIO',
      }),
    });

    setSalvandoNovoVei(false);
    if (res.sucesso && res.dados) {
      const novo = res.dados;
      setVeiculos((prev) => [novo, ...prev]);
      setVeiculoId(novo.id);
      setShowModalNovoVeiculo(false);
      setNovoVeiPlaca('');
      setNovoVeiMarca('');
      setNovoVeiModelo('');
      setNovoVeiAno(2022);
      setNovoVeiCor('Prata');
    } else {
      setErrorMsg(res.mensagem || 'Falha ao cadastrar veículo rápido');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteId) {
      setErrorMsg('Selecione o cliente contratante.');
      return;
    }

    if (modalidadeObjeto === 'VEICULO' && !veiculoId) {
      setErrorMsg('Selecione o veículo atendido.');
      return;
    }

    if (modalidadeObjeto === 'BANCADA' && !objetoBancadaNome.trim()) {
      setErrorMsg('Informe qual ferramenta, peça ou objeto será trabalhado (ex: Rastelo, Foice).');
      return;
    }

    setLoadingSubmit(true);
    setErrorMsg('');

    let targetVeiculoId = veiculoId;

    // Se for Serviço de Bancada / Ferramenta (sem carro), cria registro de objeto técnico automaticamente
    if (modalidadeObjeto === 'BANCADA') {
      const sufixo = String(Math.floor(1000 + Math.random() * 9000));
      const placaBancada = `SRV${sufixo}`;
      const resObj = await apiRequest<Veiculo>('/veiculos', {
        method: 'POST',
        body: JSON.stringify({
          clienteId,
          placa: placaBancada,
          marca: 'Bancada / Avulso',
          modelo: objetoBancadaNome.trim(),
          anoFabricacao: new Date().getFullYear(),
          anoModelo: new Date().getFullYear(),
          cor: objetoBancadaTipo,
          combustivel: 'N/A',
          categoriaCodigo: 'OUTRO',
        }),
      });

      if (!resObj.sucesso || !resObj.dados) {
        setLoadingSubmit(false);
        setErrorMsg(resObj.mensagem || 'Não foi possível registrar o item/ferramenta de bancada.');
        return;
      }
      targetVeiculoId = resObj.dados.id;
    }

    const res = await apiRequest<any>('/atendimentos', {
      method: 'POST',
      body: JSON.stringify({
        clienteId,
        veiculoId: targetVeiculoId,
        queixaPrincipal,
        previsaoEntrega: previsaoEntrega ? new Date(previsaoEntrega).toISOString() : undefined,
        quilometragem: modalidadeObjeto === 'BANCADA' ? 0 : Number(quilometragem),
        nivelCombustivel: modalidadeObjeto === 'BANCADA' ? 'RESERVA' : nivelCombustivel,
        pertencesDeixados,
        avariasPrevias,
        temEstepe: modalidadeObjeto === 'BANCADA' ? false : temEstepe,
        temMacaco: modalidadeObjeto === 'BANCADA' ? false : temMacaco,
        temChaveRoda: modalidadeObjeto === 'BANCADA' ? false : temChaveRoda,
        temManualChaveReserva: modalidadeObjeto === 'BANCADA' ? false : temManualChaveReserva,
        assinaturaEntradaBase64: assinaturaEntrada || undefined,
      }),
    });

    if (res.sucesso && res.dados?.id) {
      const atendId = res.dados.id;

      // Persistir todas as fotos anexadas na recepção diretamente no banco PostgreSQL
      if (fotosVistoria.length > 0) {
        await Promise.all(
          fotosVistoria.map((foto) =>
            apiRequest(`/atendimentos/${atendId}/fotos`, {
              method: 'POST',
              body: JSON.stringify({
                etapa: 'RECEPCAO',
                legenda: foto.label,
                url: foto.url,
              }),
            })
          )
        );
      }
    }

    if (res.sucesso && res.dados?.id && gerarOSImediata) {
      const atendId = res.dados.id;
      const srvSelecionado = catalogoServicos.find((s) => s.id === servicoCatalogoId);
      const descAtividade = srvSelecionado
        ? `${srvSelecionado.nome} — ${modalidadeObjeto === 'BANCADA' ? objetoBancadaNome.trim() : queixaPrincipal}`
        : queixaPrincipal;
      const tempoEst = srvSelecionado ? srvSelecionado.tempoEstimadoMinutos : 30;
      const valorUnit = srvSelecionado ? Number(valorServicoInicial || srvSelecionado.valorSugerido) : Number(valorServicoInicial || 50);

      // Planejar a OS automaticamente
      const resOS = await apiRequest<any>('/os/planejar', {
        method: 'POST',
        body: JSON.stringify({
          atendimentoId: atendId,
          observacoesTecnicas:
            modalidadeObjeto === 'BANCADA'
              ? `Serviço de Bancada / Ferramenta: ${objetoBancadaNome.trim()} (${objetoBancadaTipo}). Solicitação: ${queixaPrincipal}`
              : `Abertura direta com OS: ${queixaPrincipal}`,
          atividades: [
            {
              descricao: descAtividade,
              tempoEstimadoMinutos: tempoEst,
            },
          ],
        }),
      });

      // Sincronizar o valor do serviço na OS/Orçamento para faturamento imediato
      if (resOS.sucesso && resOS.dados?.id && valorUnit > 0) {
        await apiRequest(`/os/${resOS.dados.id}/adicionar-servico`, {
          method: 'POST',
          body: JSON.stringify({
            tipo: 'SERVICO',
            descricao: descAtividade,
            quantidade: 1,
            valorUnitario: valorUnit,
            tempoEstimadoMinutos: tempoEst,
            criarAtividade: false, // A atividade principal já foi criada no /os/planejar
          }),
        });
      }
    }

    setLoadingSubmit(false);
    if (res.sucesso) {
      onSuccess();
    } else {
      setErrorMsg(res.mensagem || 'Falha ao abrir atendimento');
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.75)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px',
    }}>
      <div className="glass-panel" style={{
        width: '100%',
        maxWidth: '740px',
        maxHeight: '90vh',
        overflowY: 'auto',
        background: 'var(--bg-surface)',
        padding: '30px',
        borderRadius: 'var(--radius-lg)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
          <div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ClipboardList size={22} color="var(--primary)" /> Abertura de Atendimento (Recepção)
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Inicie a jornada de serviço com dados do cliente, veículo, medições de entrada e checklist (HU-008/009).
            </p>
          </div>
          <button onClick={onClose} className="btn btn-secondary" style={{ padding: '6px', borderRadius: '50%' }}>
            <X size={18} />
          </button>
        </div>

        {errorMsg && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.15)',
            color: '#f87171',
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.84rem'
          }}>
            <AlertCircle size={16} /> {errorMsg}
          </div>
        )}

        {loadingListas ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Carregando cadastros...
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Seletor de Modalidade: Veículo Automotivo vs Ferramenta / Solda / Bancada */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '10px',
                background: 'var(--bg-subtle)',
                padding: '6px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setModalidadeObjeto('VEICULO');
                  setGerarOSImediata(false);
                }}
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: modalidadeObjeto === 'VEICULO' ? '1.5px solid var(--primary)' : '1px solid transparent',
                  background: modalidadeObjeto === 'VEICULO' ? 'var(--primary-glow)' : 'transparent',
                  color: modalidadeObjeto === 'VEICULO' ? 'var(--primary)' : 'var(--text-muted)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                🚗 Veículo Automotivo (Com Placa)
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalidadeObjeto('BANCADA');
                  if (!queixaPrincipal) {
                    setQueixaPrincipal('Solda e recuperação de ferramenta / peça');
                  }
                }}
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: modalidadeObjeto === 'BANCADA' ? '1.5px solid var(--accent-amber)' : '1px solid transparent',
                  background: modalidadeObjeto === 'BANCADA' ? 'rgba(245, 158, 11, 0.16)' : 'transparent',
                  color: modalidadeObjeto === 'BANCADA' ? 'var(--accent-amber)' : 'var(--text-muted)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                🛠️ Ferramenta / Solda / Bancada (Sem Placa)
              </button>
            </div>

            {/* Busca Rápida por Placa (Auto-preenchimento de Cliente, Veículo e Última KM) */}
            {modalidadeObjeto === 'VEICULO' && (
              <div
                style={{
                  background: 'rgba(14, 165, 233, 0.06)',
                  border: '1px solid rgba(14, 165, 233, 0.25)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '10px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <Search size={15} color="var(--primary)" />
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)' }}>
                    Consulta Rápida por Placa:
                  </span>
                  <input
                    type="text"
                    maxLength={8}
                    value={buscaPlaca}
                    onChange={(e) => setBuscaPlaca(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleConsultarPlaca();
                      }
                    }}
                    placeholder="Ex: BRA2E19"
                    className="input-field"
                    style={{ width: '150px', padding: '5px 10px', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase' }}
                  />
                  <button
                    type="button"
                    disabled={consultandoPlaca}
                    onClick={handleConsultarPlaca}
                    className="btn btn-secondary"
                    style={{ padding: '5px 12px', fontSize: '0.76rem' }}
                  >
                    {consultandoPlaca ? 'Buscando...' : 'Buscar / Validar'}
                  </button>
                </div>
                {statusPlacaMsg && (
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-main)' }}>{statusPlacaMsg}</div>
                )}
              </div>
            )}

            {/* Seleção de Cliente e Veículo/Ferramenta com Ações Rápidas */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: 0 }}>
                    <User size={14} color="var(--primary)" /> Cliente Contratante
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowModalNovoCliente(true)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary)',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: 0,
                    }}
                  >
                    <Plus size={12} /> + Novo Cliente
                  </button>
                </div>
                <select
                  value={clienteId}
                  onChange={(e) => setClienteId(e.target.value)}
                  className="input-field"
                  required
                >
                  <option value="">Selecione o Cliente...</option>
                  {clientes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nomeRazao} ({c.telefone})
                    </option>
                  ))}
                </select>
              </div>

              {modalidadeObjeto === 'VEICULO' ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: 0 }}>
                      <Car size={14} color="var(--primary)" /> Veículo Atendido
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (!clienteId) {
                          setErrorMsg('Selecione ou cadastre o cliente antes de adicionar um veículo.');
                          return;
                        }
                        setShowModalNovoVeiculo(true);
                        if (fipeMarcas.length === 0) {
                          carregarMarcasFipe(fipeTipo);
                        }
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--primary)',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: 0,
                      }}
                    >
                      <Plus size={12} /> + Novo Veículo
                    </button>
                  </div>
                  <select
                    value={veiculoId}
                    onChange={(e) => setVeiculoId(e.target.value)}
                    className="input-field"
                    required
                  >
                    <option value="">Selecione o Veículo...</option>
                    {veiculos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.placa} — {v.marca} {v.modelo} ({v.categoria})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="input-label">🛠️ Qual Ferramenta / Peça / Objeto? *</label>
                  <input
                    type="text"
                    required
                    value={objetoBancadaNome}
                    onChange={(e) => setObjetoBancadaNome(e.target.value)}
                    placeholder="Ex: Rastelo de ferro, Foice, Enxada, Suporte..."
                    className="input-field"
                  />
                </div>
              )}
            </div>

            {/* Seleção Rápida do Catálogo de Serviços (Para Solda, Ferramentas ou Serviços Rápidos) */}
            <div
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px', alignItems: 'end' }}>
                <div>
                  <label className="input-label">
                    📋 Selecionar Serviço do Catálogo da Oficina (Opcional)
                  </label>
                  <select
                    value={servicoCatalogoId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setServicoCatalogoId(id);
                      const srv = catalogoServicos.find((s) => s.id === id);
                      if (srv) {
                        setValorServicoInicial(srv.valorSugerido);
                        setQueixaPrincipal(
                          `${srv.nome}${objetoBancadaNome ? ` em ${objetoBancadaNome}` : ''}${srv.descricaoPadrao ? ` — ${srv.descricaoPadrao}` : ''}`
                        );
                      }
                    }}
                    className="input-field"
                  >
                    <option value="">-- Digitar livremente abaixo ou escolher do catálogo --</option>
                    {catalogoServicos.map((s) => (
                      <option key={s.id} value={s.id}>
                        [{s.codigo}] {s.nome} — R$ {s.valorSugerido.toFixed(2)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="input-label">Valor Combinado (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={valorServicoInicial}
                    onChange={(e) => setValorServicoInicial(Number(e.target.value))}
                    className="input-field"
                  />
                </div>
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: 'var(--primary)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={gerarOSImediata}
                  onChange={(e) => setGerarOSImediata(e.target.checked)}
                />
                ⚡ Pular Recepção/Orçamento e já abrir direto em Execução (OS pronta — opcional apenas se já aprovado no balcão)
              </label>
            </div>

            {/* Queixa Principal / Descrição do Serviço */}
            <div>
              <label className="input-label">
                {modalidadeObjeto === 'BANCADA'
                  ? 'Descrição do Serviço a Executar (Solda, Reparo, Afiação, etc.) *'
                  : 'Relato / Queixa Principal do Cliente (Sintomas ou Serviço Solicitado) *'}
              </label>
              <textarea
                required
                rows={2}
                value={queixaPrincipal}
                onChange={(e) => setQueixaPrincipal(e.target.value)}
                placeholder={
                  modalidadeObjeto === 'BANCADA'
                    ? 'Ex: Soldar dentes e cabo do rastelo de ferro + solda na trinca da foice roçadeira...'
                    : 'Ex: Barulho na suspensão dianteira ao passar em lombadas, revisão de freios...'
                }
                className="input-field"
                style={{ resize: 'vertical' }}
              />
            </div>

            {/* Medições e Entrada (Apenas quando for Veículo Automotivo) */}
            {modalidadeObjeto === 'VEICULO' && (
              <>
                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '14px' }}>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#38bdf8', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Gauge size={16} /> Medições de Entrada no Pátio (HU-009)
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                    <div>
                      <label className="input-label">Quilometragem (KM)</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={quilometragem}
                        onChange={(e) => setQuilometragem(Number(e.target.value))}
                        className="input-field"
                        placeholder="Ex: 68500"
                      />
                    </div>

                    <div>
                      <label className="input-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Fuel size={14} /> Nível de Combustível
                      </label>
                      <select
                        value={nivelCombustivel}
                        onChange={(e) => setNivelCombustivel(e.target.value)}
                        className="input-field"
                      >
                        <option value="RESERVA">Reserva</option>
                        <option value="UM_QUARTO">1/4 Tanque</option>
                        <option value="MEIO">1/2 Tanque (Meio)</option>
                        <option value="TRES_QUARTOS">3/4 Tanque</option>
                        <option value="CHEIO">Tanque Cheio</option>
                      </select>
                    </div>

                    <div>
                      <label className="input-label">Previsão Prometida</label>
                      <input
                        type="date"
                        value={previsaoEntrega}
                        onChange={(e) => setPrevisaoEntrega(e.target.value)}
                        className="input-field"
                      />
                    </div>
                  </div>
                </div>

                {/* Checklist Rápido de Recepção */}
                <div style={{
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '14px',
                }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CheckSquare size={14} color="var(--primary)" /> Checklist Obrigatório de Entrada
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={temEstepe} onChange={(e) => setTemEstepe(e.target.checked)} />
                      Possui Estepe
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={temMacaco} onChange={(e) => setTemMacaco(e.target.checked)} />
                      Possui Macaco
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={temChaveRoda} onChange={(e) => setTemChaveRoda(e.target.checked)} />
                      Chave de Roda
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={temManualChaveReserva} onChange={(e) => setTemManualChaveReserva(e.target.checked)} />
                      Manual / Chave Reserva
                    </label>
                  </div>
                </div>
              </>
            )}

            {/* Avarias e Pertences */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label className="input-label">
                  {modalidadeObjeto === 'BANCADA'
                    ? 'Estado Inicial / Danos da Peça ou Objeto'
                    : 'Avarias Prévias na Lataria / Vidros'}
                </label>
                <input
                  type="text"
                  value={avariasPrevias}
                  onChange={(e) => setAvariasPrevias(e.target.value)}
                  placeholder={
                    modalidadeObjeto === 'BANCADA'
                      ? 'Ex: Cabo solto, trinca na base metálica, ferrugem...'
                      : 'Ex: Risco na porta do motorista, para-brisa trincado'
                  }
                  className="input-field"
                />
              </div>

              <div>
                <label className="input-label">
                  {modalidadeObjeto === 'BANCADA'
                    ? 'Acessórios / Itens Deixados Junto'
                    : 'Pertences Deixados no Interior'}
                </label>
                <input
                  type="text"
                  value={pertencesDeixados}
                  onChange={(e) => setPertencesDeixados(e.target.value)}
                  placeholder={
                    modalidadeObjeto === 'BANCADA'
                      ? 'Ex: Parafusos, capa protetora, suporte original'
                      : 'Ex: Cadeira de bebê, cabo de celular no console'
                  }
                  className="input-field"
                />
              </div>
            </div>

            {/* Seção de Fotos da Entrada / Vistoria (Disponível em Todos os Planos) */}
            <div
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid rgba(14, 165, 233, 0.35)',
                borderRadius: 'var(--radius-sm)',
                padding: '14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Camera size={16} /> Fotos de Entrada / Vistoria ({fotosVistoria.length})
                </div>
                <input
                  type="text"
                  value={legendaFotoEntrada}
                  onChange={(e) => setLegendaFotoEntrada(e.target.value)}
                  placeholder="Legenda da próxima foto (opcional)..."
                  className="input-field"
                  style={{ width: '240px', padding: '5px 10px', fontSize: '0.76rem' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '10px' }}>
                {fotosVistoria.map((f) => (
                  <div
                    key={f.id}
                    style={{
                      position: 'relative',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      border: '1px solid var(--border-subtle)',
                      background: '#000',
                      height: '92px',
                    }}
                  >
                    <img src={f.url} alt={f.label} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button
                      type="button"
                      onClick={() => handleRemoverFotoEntrada(f.id)}
                      style={{
                        position: 'absolute',
                        top: '4px',
                        right: '4px',
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        border: 'none',
                        background: 'rgba(239, 68, 68, 0.9)',
                        color: '#ffffff',
                        fontSize: '0.68rem',
                        cursor: 'pointer',
                      }}
                      title="Remover foto"
                    >
                      ✕
                    </button>
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        left: 0,
                        right: 0,
                        background: 'rgba(0,0,0,0.72)',
                        color: '#fff',
                        fontSize: '0.64rem',
                        padding: '2px 4px',
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {f.label}
                    </div>
                  </div>
                ))}

                <label
                  style={{
                    height: '92px',
                    border: '1.5px dashed rgba(14, 165, 233, 0.5)',
                    borderRadius: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    background: 'var(--bg-card)',
                    color: 'var(--primary)',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'center',
                    padding: '6px',
                  }}
                >
                  <UploadCloud size={18} color="var(--primary)" />
                  <span>+ Anexar / Tirar Foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleUploadFotoEntrada}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            </div>


            {/* Assinatura Digital do Cliente no Check-in (Opcional) */}
            <AssinaturaDigitalPad
              titulo="Assinatura Digital de Entrada / Check-in (Opcional)"
              subtitulo="Coleta assinatura do cliente no celular, tablet ou computador confirmando entrada, pertences e fotos"
              onChange={setAssinaturaEntrada}
              altura={120}
            />

            {/* Botões */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '14px' }}>
              <button type="button" onClick={onClose} className="btn btn-secondary">
                Cancelar
              </button>
              <button type="submit" disabled={loadingSubmit} className="btn btn-primary" style={{ minWidth: '180px' }}>
                <Check size={16} /> {loadingSubmit ? 'Confirmando...' : 'Confirmar Atendimento'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Submodal: Cadastro Rápido de Cliente */}
      {showModalNovoCliente && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: '20px',
          }}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '460px',
              background: 'var(--bg-surface)',
              border: '1px solid rgba(56, 189, 248, 0.2)',
              borderRadius: 'var(--radius-lg)',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <User size={18} color="var(--primary)" /> Cadastro Rápido de Cliente
              </h3>
              <button
                type="button"
                onClick={() => setShowModalNovoCliente(false)}
                className="btn btn-secondary"
                style={{ padding: '4px', borderRadius: '50%' }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCriarClienteRapido} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label className="input-label">Nome Completo / Razão Social *</label>
                <input
                  type="text"
                  required
                  value={novoCliNome}
                  onChange={(e) => setNovoCliNome(e.target.value)}
                  placeholder="Ex: João da Silva"
                  className="input-field"
                  autoFocus
                />
              </div>

              <div>
                <label className="input-label">Telefone / WhatsApp *</label>
                <input
                  type="text"
                  required
                  value={novoCliTelefone}
                  onChange={(e) => setNovoCliTelefone(e.target.value)}
                  placeholder="Ex: (11) 98765-4321"
                  className="input-field"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="input-label">CPF / CNPJ (Opcional)</label>
                  <input
                    type="text"
                    value={novoCliCpfCnpj}
                    onChange={(e) => setNovoCliCpfCnpj(e.target.value)}
                    placeholder="000.000.000-00"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="input-label">E-mail (Opcional)</label>
                  <input
                    type="email"
                    value={novoCliEmail}
                    onChange={(e) => setNovoCliEmail(e.target.value)}
                    placeholder="cliente@email.com"
                    className="input-field"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowModalNovoCliente(false)}
                  className="btn btn-secondary"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoNovoCli}
                  className="btn btn-primary"
                >
                  <Check size={16} /> {salvandoNovoCli ? 'Salvando...' : 'Salvar e Selecionar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submodal: Cadastro Rápido de Veículo */}
      {showModalNovoVeiculo && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: '20px',
          }}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '460px',
              background: 'var(--bg-surface)',
              border: '1px solid rgba(56, 189, 248, 0.2)',
              borderRadius: 'var(--radius-lg)',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Car size={18} color="var(--primary)" /> Cadastro Rápido de Veículo
              </h3>
              <button
                type="button"
                onClick={() => setShowModalNovoVeiculo(false)}
                className="btn btn-secondary"
                style={{ padding: '4px', borderRadius: '50%' }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCriarVeiculoRapido} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Preenchimento Inteligente pela Tabela FIPE Oficial */}
              <div
                style={{
                  background: 'rgba(14, 165, 233, 0.06)',
                  border: '1px solid rgba(14, 165, 233, 0.25)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Sparkles size={13} /> Preenchimento Rápido Tabela FIPE
                  </span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {(['carros', 'motos', 'caminhoes'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setFipeTipo(t);
                          carregarMarcasFipe(t);
                        }}
                        className={`btn ${fipeTipo === t ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ padding: '2px 8px', fontSize: '0.68rem', textTransform: 'capitalize' }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {fipeMarcas.length > 0 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                    <select
                      value={fipeMarcaId}
                      onChange={(e) => handleSelecionarMarcaFipe(e.target.value)}
                      className="input-field"
                      style={{ padding: '5px 8px', fontSize: '0.74rem' }}
                    >
                      <option value="">1. Marca FIPE...</option>
                      {fipeMarcas.map((m) => (
                        <option key={m.codigo} value={m.codigo}>
                          {m.nome}
                        </option>
                      ))}
                    </select>

                    <select
                      value={fipeModeloId}
                      disabled={fipeModelos.length === 0}
                      onChange={(e) => handleSelecionarModeloFipe(e.target.value)}
                      className="input-field"
                      style={{ padding: '5px 8px', fontSize: '0.74rem' }}
                    >
                      <option value="">2. Modelo FIPE...</option>
                      {fipeModelos.map((m) => (
                        <option key={m.codigo} value={String(m.codigo)}>
                          {m.nome}
                        </option>
                      ))}
                    </select>

                    {fipeAnos.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const anoStr = e.target.value;
                          const match = anoStr.match(/^(\d{4})/);
                          if (match) setNovoVeiAno(Number(match[1]));
                        }}
                        className="input-field"
                        style={{ gridColumn: 'span 2', padding: '5px 8px', fontSize: '0.74rem' }}
                      >
                        <option value="">3. Selecionar Ano/Versão FIPE...</option>
                        {fipeAnos.map((a) => (
                          <option key={a.codigo} value={a.codigo}>
                            {a.nome}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {carregandoFipe ? 'Consultando Tabela FIPE...' : 'Preencha manualmente abaixo ou clique em Carros/Motos/Caminhões acima.'}
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="input-label">Placa *</label>
                  <input
                    type="text"
                    required
                    maxLength={8}
                    value={novoVeiPlaca}
                    onChange={(e) => setNovoVeiPlaca(e.target.value.toUpperCase())}
                    placeholder="BRA2E19"
                    className="input-field"
                    style={{ textTransform: 'uppercase', fontWeight: 700 }}
                    autoFocus
                  />
                </div>
                <div>
                  <label className="input-label">Marca (Ex: Toyota)</label>
                  <input
                    type="text"
                    value={novoVeiMarca}
                    onChange={(e) => setNovoVeiMarca(e.target.value)}
                    placeholder="Toyota, Ford, VW..."
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="input-label">Modelo *</label>
                <input
                  type="text"
                  required
                  value={novoVeiModelo}
                  onChange={(e) => setNovoVeiModelo(e.target.value)}
                  placeholder="Ex: Corolla XEi 2.0"
                  className="input-field"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="input-label">Ano</label>
                  <input
                    type="number"
                    value={novoVeiAno}
                    onChange={(e) => setNovoVeiAno(Number(e.target.value))}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="input-label">Cor</label>
                  <input
                    type="text"
                    value={novoVeiCor}
                    onChange={(e) => setNovoVeiCor(e.target.value)}
                    placeholder="Ex: Prata, Preto"
                    className="input-field"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowModalNovoVeiculo(false)}
                  className="btn btn-secondary"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoNovoVei}
                  className="btn btn-primary"
                >
                  <Check size={16} /> {salvandoNovoVei ? 'Salvando...' : 'Salvar e Selecionar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
