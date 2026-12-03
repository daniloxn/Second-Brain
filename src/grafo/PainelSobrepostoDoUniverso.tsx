// Painel translúcido com desfoque que flutua sobre o universo 3D para ler notas,
// gerenciar arquivos/pastas, marcadores, cores, histórico de versões e configurações.

import { useEffect, useState } from "react";
import {
  Activity,
  FileText,
  FolderOpen,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  X,
} from "lucide-react";
import { TelaDeAtividade } from "../atividade/TelaDeAtividade";
import { DialogoOperacaoArquivo, type PedidoDeOperacao } from "../arquivos/DialogoOperacaoArquivo";
import { ExploradorDeArquivos } from "../arquivos/ExploradorDeArquivos";
import {
  apagarCaminho,
  criarPastaNoCofre,
  duplicarArquivo,
  moverCaminho,
  renomearCaminho,
  type NoArvore,
} from "../cofre/chamadasCofre";
import { TelaDeConfiguracoes } from "../configuracoes/TelaDeConfiguracoes";
import { criarNota, type MetadadosDasNotas, type NotaIndice } from "../notas/chamadasNotas";
import { ListaDeNotas } from "../notas/ListaDeNotas";
import { ModalHistoricoDaNota } from "../notas/ModalHistoricoDaNota";
import { NotaAberta } from "../notas/NotaAberta";
import { useFechamentoAnimado } from "./useFechamentoAnimado";
import { useJanelaFlutuante, type DirecaoRedimensionamento } from "./useJanelaFlutuante";

const ALCAS_REDIMENSIONAMENTO: Array<{ direcao: DirecaoRedimensionamento; rotulo: string }> = [
  { direcao: "n", rotulo: "Redimensionar borda superior" },
  { direcao: "s", rotulo: "Redimensionar borda inferior" },
  { direcao: "l", rotulo: "Redimensionar borda direita" },
  { direcao: "o", rotulo: "Redimensionar borda esquerda" },
  { direcao: "no", rotulo: "Redimensionar canto superior esquerdo" },
  { direcao: "nl", rotulo: "Redimensionar canto superior direito" },
  { direcao: "so", rotulo: "Redimensionar canto inferior esquerdo" },
  { direcao: "sl", rotulo: "Redimensionar canto inferior direito" },
];

export type TelaSobreposta = "arquivos" | "atividade" | "configuracoes";

interface Props {
  telaAtiva: TelaSobreposta;
  nomeDoCofre: string;
  pastaDoCofre: string;
  arvoreDoCofre: NoArvore;
  indiceDeNotas: NotaIndice[];
  caminhoDaNotaAberta: string | null;
  versaoDaAtualizacao: number;
  metadados: MetadadosDasNotas;
  mensagemDeErro: string | null;
  aoMudarTela: (tela: TelaSobreposta) => void;
  aoFechar: () => void;
  aoAbrirNota: (caminhoDaNota: string) => void;
  aoVoltarParaLista: () => void;
  aoCriarNota: (nomeDigitado: string) => Promise<void>;
  aoClicarNoWikilink: (alvoDoLink: string) => void;
  aoAtualizar: () => Promise<void> | void;
  aoTrocarPasta: () => void;
  aoAlternarMarcador: (caminho: string) => void;
  aoDefinirCor: (caminho: string, cor: string | null) => void;
}

/** Renderiza arquivos, ações de arquivo/nota e configurações em vidro fosco sobre o universo 3D. */
export function PainelSobrepostoDoUniverso({
  telaAtiva,
  nomeDoCofre,
  pastaDoCofre,
  arvoreDoCofre,
  indiceDeNotas,
  caminhoDaNotaAberta,
  versaoDaAtualizacao,
  metadados,
  mensagemDeErro,
  aoMudarTela,
  aoFechar,
  aoAbrirNota,
  aoVoltarParaLista,
  aoCriarNota,
  aoClicarNoWikilink,
  aoAtualizar,
  aoTrocarPasta,
  aoAlternarMarcador,
  aoDefinirCor,
}: Props) {
  const { fechando, fecharComAnimacao } = useFechamentoAnimado(aoFechar);
  const [pedidoDeOperacao, setPedidoDeOperacao] = useState<PedidoDeOperacao | null>(null);
  const [historicoAlvo, setHistoricoAlvo] = useState<{ caminho: string; nome: string } | null>(null);
  const [chaveRecargaNota, setChaveRecargaNota] = useState(0);
  const [erroOperacao, setErroOperacao] = useState<string | null>(null);
  const [barraLateralAberta, setBarraLateralAberta] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("segundo-cerebro:barra-esquerda-aberta") !== "false";
    } catch {
      return true;
    }
  });
  const {
    estiloJanela,
    maximizada,
    interagindo,
    alternarMaximizar,
    iniciarArrasteDaBarra,
    iniciarRedimensionamento,
  } = useJanelaFlutuante();

  function alternarBarraLateral() {
    setBarraLateralAberta((anterior) => {
      const proximo = !anterior;
      try {
        window.localStorage.setItem("segundo-cerebro:barra-esquerda-aberta", String(proximo));
      } catch {
        // Ignora indisponibilidade de armazenamento local.
      }
      return proximo;
    });
  }

  function abrirNotaRelativa(relativo: string) {
    const alvoLimpo = relativo.replace(/\\/g, "/").toLowerCase();
    const encontrada = indiceDeNotas.find((nota) =>
      nota.caminho.replace(/\\/g, "/").toLowerCase().endsWith(`/${alvoLimpo}`),
    );
    if (encontrada) {
      aoAbrirNota(encontrada.caminho);
      return;
    }
    const separador = pastaDoCofre.includes("\\") ? "\\" : "/";
    const baseLimpa = pastaDoCofre.replace(/[\\/]+$/, "");
    aoAbrirNota(`${baseLimpa}${separador}${relativo.replace(/[\\/]+/g, separador)}`);
  }

  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === "Escape" && !pedidoDeOperacao && !historicoAlvo) fecharComAnimacao();
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [fecharComAnimacao, pedidoDeOperacao, historicoAlvo]);

  const marcadoresSet = new Set(metadados.marcadores);

  function caminhoNotaAposMover(caminhoAtual: string | null, origem: string, novoDestino: string): string | null {
    if (!caminhoAtual) return null;
    const atualNorm = caminhoAtual.replace(/\\/g, "/");
    const origemNorm = origem.replace(/\\/g, "/").replace(/\/+$/, "");
    if (atualNorm.toLowerCase() === origemNorm.toLowerCase()) return novoDestino;
    if (atualNorm.toLowerCase().startsWith(`${origemNorm.toLowerCase()}/`)) {
      const sufixo = caminhoAtual.slice(origem.length);
      return `${novoDestino}${sufixo}`;
    }
    return null;
  }

  async function executarOperacao(valorInformado: string) {
    if (!pedidoDeOperacao) return;
    setErroOperacao(null);
    if (pedidoDeOperacao.tipo === "novo-arquivo") {
      const criado = await criarNota(pedidoDeOperacao.pastaAlvo, valorInformado);
      await aoAtualizar();
      aoAbrirNota(criado);
    } else if (pedidoDeOperacao.tipo === "nova-pasta") {
      const relativo = pedidoDeOperacao.prefixoRelativo
        ? `${pedidoDeOperacao.prefixoRelativo}/${valorInformado}`
        : valorInformado;
      await criarPastaNoCofre(relativo);
      await aoAtualizar();
    } else if (pedidoDeOperacao.tipo === "renomear") {
      const novoCaminho = await renomearCaminho(pedidoDeOperacao.caminho, valorInformado);
      const notaReaberta = caminhoNotaAposMover(caminhoDaNotaAberta, pedidoDeOperacao.caminho, novoCaminho);
      if (notaReaberta) aoAbrirNota(notaReaberta);
      await aoAtualizar();
    } else if (pedidoDeOperacao.tipo === "mover") {
      const novoCaminho = await moverCaminho(pedidoDeOperacao.caminho, valorInformado);
      const notaReaberta = caminhoNotaAposMover(caminhoDaNotaAberta, pedidoDeOperacao.caminho, novoCaminho);
      if (notaReaberta) aoAbrirNota(notaReaberta);
      await aoAtualizar();
    } else if (pedidoDeOperacao.tipo === "apagar") {
      await apagarCaminho(pedidoDeOperacao.caminho);
      if (
        caminhoDaNotaAberta === pedidoDeOperacao.caminho ||
        caminhoNotaAposMover(caminhoDaNotaAberta, pedidoDeOperacao.caminho, "") !== null
      ) {
        aoVoltarParaLista();
      }
      await aoAtualizar();
    }
  }

  async function moverPorArraste(caminhoOrigem: string, pastaDestino: string) {
    setErroOperacao(null);
    try {
      const novoCaminho = await moverCaminho(caminhoOrigem, pastaDestino);
      const notaReaberta = caminhoNotaAposMover(caminhoDaNotaAberta, caminhoOrigem, novoCaminho);
      if (notaReaberta) aoAbrirNota(notaReaberta);
      await aoAtualizar();
    } catch (falha) {
      setErroOperacao(String(falha));
    }
  }

  async function duplicarEAbrir(caminho: string) {
    setErroOperacao(null);
    const copia = await duplicarArquivo(caminho);
    await aoAtualizar();
    if (/\.md$/i.test(copia)) aoAbrirNota(copia);
  }

  const tituloDaJanela =
    telaAtiva === "arquivos"
      ? "Arquivos e notas"
      : telaAtiva === "atividade"
        ? "Alterações do cofre"
        : "Configurações da pasta";

  return (
    <div
      className="universo-sobreposicao-veu"
      aria-label={tituloDaJanela}
    >
      <section
        className={`universo-sobreposicao ${interagindo ? "universo-sobreposicao-arrastando" : ""} ${fechando ? "universo-sobreposicao-fechando" : ""}`}
        style={estiloJanela}
        role="dialog"
        aria-modal="false"
        aria-label={tituloDaJanela}
      >
        {ALCAS_REDIMENSIONAMENTO.map((alca) => (
          <div
            key={alca.direcao}
            className={`universo-sobreposicao-alca universo-sobreposicao-alca-${alca.direcao}`}
            role="separator"
            aria-label={alca.rotulo}
            onPointerDown={(evento) => iniciarRedimensionamento(alca.direcao, evento)}
          />
        ))}
        <header
          className="universo-sobreposicao-topo"
          onPointerDown={iniciarArrasteDaBarra}
          onDoubleClick={(evento) => {
            const alvo = evento.target as HTMLElement | null;
            if (!alvo?.closest("button, a, input, [role='tab']")) alternarMaximizar();
          }}
        >
          <div className="universo-sobreposicao-abas" role="tablist" aria-label="Telas sobre o universo">
            {telaAtiva === "arquivos" && (
              <button
                type="button"
                className="universo-sobreposicao-barra-botao"
                aria-label={barraLateralAberta ? "Recolher barra lateral" : "Mostrar barra lateral"}
                aria-pressed={barraLateralAberta}
                title={barraLateralAberta ? "Recolher barra de arquivos" : "Mostrar barra de arquivos"}
                onClick={alternarBarraLateral}
              >
                {barraLateralAberta ? <PanelLeftClose size={15} aria-hidden="true" /> : <PanelLeftOpen size={15} aria-hidden="true" />}
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={telaAtiva === "arquivos"}
              className={telaAtiva === "arquivos" ? "aba-ativa" : ""}
              onClick={() => aoMudarTela("arquivos")}
            >
              <FileText size={15} aria-hidden="true" />
              <span>Arquivos e notas</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={telaAtiva === "atividade"}
              className={telaAtiva === "atividade" ? "aba-ativa" : ""}
              onClick={() => aoMudarTela("atividade")}
            >
              <Activity size={15} aria-hidden="true" />
              <span>Alterações</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={telaAtiva === "configuracoes"}
              className={telaAtiva === "configuracoes" ? "aba-ativa" : ""}
              onClick={() => aoMudarTela("configuracoes")}
            >
              <Settings2 size={15} aria-hidden="true" />
              <span>Configurações</span>
            </button>
          </div>

          <div className="universo-sobreposicao-acoes">
            <button type="button" className="botao-secundario" onClick={aoTrocarPasta} title={pastaDoCofre}>
              <FolderOpen size={14} aria-hidden="true" />
              <span>{nomeDoCofre}</span>
            </button>
            <button
              type="button"
              className="universo-sobreposicao-fechar"
              aria-label={maximizada ? "Restaurar tamanho" : "Maximizar tela"}
              title={maximizada ? "Restaurar tamanho" : "Maximizar tela"}
              onClick={alternarMaximizar}
            >
              {maximizada ? <Minimize2 size={15} aria-hidden="true" /> : <Maximize2 size={15} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="universo-sobreposicao-fechar"
              aria-label="Voltar ao universo"
              title="Voltar ao universo (Esc)"
              onClick={fecharComAnimacao}
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>
        </header>

        {(erroOperacao ?? mensagemDeErro) && (
          <p role="alert" className="erro faixa">{erroOperacao ?? mensagemDeErro}</p>
        )}

        {telaAtiva === "arquivos" ? (
          <div className={`universo-sobreposicao-arquivos ${barraLateralAberta ? "" : "universo-sobreposicao-arquivos-recolhida"}`}>
            <ExploradorDeArquivos
              nomeDoCofre={nomeDoCofre}
              pastaDoCofre={pastaDoCofre}
              arvoreDoCofre={arvoreDoCofre}
              indiceDeNotas={indiceDeNotas}
              caminhoDaNotaAberta={caminhoDaNotaAberta}
              marcadores={marcadoresSet}
              cores={metadados.cores}
              aoAbrirNota={aoAbrirNota}
              aoIniciarOperacao={setPedidoDeOperacao}
              aoMoverItem={moverPorArraste}
              aoDuplicar={(caminho) => void duplicarEAbrir(caminho)}
              aoAlternarMarcador={aoAlternarMarcador}
              aoDefinirCor={aoDefinirCor}
              aoVerHistorico={(caminho, nome) => setHistoricoAlvo({ caminho, nome })}
            />
            <div className={`universo-sobreposicao-conteudo ${caminhoDaNotaAberta ? "conteudo-nota" : ""}`}>
              {caminhoDaNotaAberta ? (
                <NotaAberta
                  key={`${caminhoDaNotaAberta}:${chaveRecargaNota}`}
                  caminhoDaNota={caminhoDaNotaAberta}
                  pastaDoCofre={pastaDoCofre}
                  versaoDaAtualizacao={versaoDaAtualizacao}
                  marcado={marcadoresSet.has(caminhoDaNotaAberta)}
                  corAtual={metadados.cores[caminhoDaNotaAberta] ?? null}
                  aoClicarNoWikilink={aoClicarNoWikilink}
                  aoClicarNoBacklink={aoAbrirNota}
                  aoVoltarParaLista={aoVoltarParaLista}
                  aoAlternarMarcador={() => aoAlternarMarcador(caminhoDaNotaAberta)}
                  aoDefinirCor={(cor) => aoDefinirCor(caminhoDaNotaAberta, cor)}
                  aoDuplicar={() => void duplicarEAbrir(caminhoDaNotaAberta)}
                  aoIniciarOperacao={setPedidoDeOperacao}
                  aoAbrirHistorico={() =>
                    setHistoricoAlvo({
                      caminho: caminhoDaNotaAberta,
                      nome: caminhoDaNotaAberta.split(/[\\/]/).pop()?.replace(/\.md$/i, "") ?? "Nota",
                    })
                  }
                />
              ) : (
                <ListaDeNotas
                  notas={indiceDeNotas}
                  pastaDoCofre={pastaDoCofre}
                  aoAbrirNota={aoAbrirNota}
                  aoCriarNota={aoCriarNota}
                />
              )}
            </div>
          </div>
        ) : telaAtiva === "atividade" ? (
          <div className="universo-sobreposicao-config">
            <TelaDeAtividade
              pastaDoCofre={pastaDoCofre}
              versaoDaAtualizacao={versaoDaAtualizacao}
              aoAbrirNotaRelativa={abrirNotaRelativa}
            />
          </div>
        ) : (
          <div className="universo-sobreposicao-config">
            <TelaDeConfiguracoes
              caminhoDoCofre={pastaDoCofre}
              aoAtualizar={aoAtualizar}
              aoTrocarCofre={aoTrocarPasta}
            />
          </div>
        )}
      </section>

      {pedidoDeOperacao && (
        <DialogoOperacaoArquivo
          pedido={pedidoDeOperacao}
          pastaDoCofre={pastaDoCofre}
          arvoreDoCofre={arvoreDoCofre}
          aoConfirmar={executarOperacao}
          aoFechar={() => setPedidoDeOperacao(null)}
        />
      )}

      {historicoAlvo && (
        <ModalHistoricoDaNota
          caminhoDaNota={historicoAlvo.caminho}
          nomeDaNota={historicoAlvo.nome}
          aoRestaurar={() => {
            setChaveRecargaNota((n) => n + 1);
            void aoAtualizar();
          }}
          aoFechar={() => setHistoricoAlvo(null)}
        />
      )}
    </div>
  );
}
