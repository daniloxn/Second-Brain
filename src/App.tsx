// Janela principal do aplicativo: mantém o universo 3D sempre em tela cheia no fundo
// e abre arquivos, leitura de notas e configurações em painéis translúcidos por cima.
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { desfazerUltimaAlteracao } from "./cofre/chamadasCofre";
import { assinarAlteracoesExternas } from "./cofre/observadorDeArquivos";
import { useCofreAberto } from "./cofre/useCofreAberto";
import type { TelaSobreposta } from "./grafo/PainelSobrepostoDoUniverso";
import { abrirOuCriarNotaPeloLink, criarNovaNotaNaPastaPadrao } from "./notas/acoesDeNota";
import {
  alternarMarcadorNota,
  definirCorNota,
  obterMetadadosNotas,
  type MetadadosDasNotas,
} from "./notas/chamadasNotas";
import { nomeDaNotaNoAlvo } from "./notas/nomesDeNota";

const TelaDoGrafoSobDemanda = lazy(() =>
  import("./grafo/TelaDoGrafoDeNotas").then((modulo) => ({ default: modulo.TelaDoGrafoDeNotas })),
);
const PainelSobrepostoSobDemanda = lazy(() =>
  import("./grafo/PainelSobrepostoDoUniverso").then((modulo) => ({ default: modulo.PainelSobrepostoDoUniverso })),
);

const METADADOS_VAZIOS: MetadadosDasNotas = { marcadores: [], cores: {} };

function normalizarCaminhoComparacao(caminho: string): string {
  const normalizado = caminho.replace(/\\/g, "/");
  return /^[a-z]:\//i.test(normalizado) ? normalizado.toLowerCase() : normalizado;
}

function ehElementoDeTextoEditavel(alvo: EventTarget | null): boolean {
  if (!(alvo instanceof HTMLElement)) return false;
  if (alvo instanceof HTMLInputElement || alvo instanceof HTMLTextAreaElement || alvo instanceof HTMLSelectElement) {
    return true;
  }
  return alvo.isContentEditable || Boolean(alvo.closest(".cm-editor"));
}

/** Mantém o universo 3D como tela principal e sobrepõe leitura de notas e configurações. */
export default function App() {
  const [telaSobreposta, setTelaSobreposta] = useState<TelaSobreposta | null>(null);
  const [caminhoDaNotaAberta, setCaminhoDaNotaAberta] = useState<string | null>(null);
  const [versaoDaAtualizacao, setVersaoDaAtualizacao] = useState(0);
  const [metadados, setMetadados] = useState<MetadadosDasNotas>(METADADOS_VAZIOS);
  const [avisoDesfazer, setAvisoDesfazer] = useState<string | null>(null);
  const cofreAberto = useCofreAberto({
    aoAbrirCofre: () => {
      setCaminhoDaNotaAberta(null);
      setVersaoDaAtualizacao((versao) => versao + 1);
    },
  });

  const caminhoNotaAbertaRef = useRef<string | null>(caminhoDaNotaAberta);
  caminhoNotaAbertaRef.current = caminhoDaNotaAberta;
  const telaSobrepostaRef = useRef<TelaSobreposta | null>(telaSobreposta);
  telaSobrepostaRef.current = telaSobreposta;
  const atualizarIndicesRef = useRef(cofreAberto.atualizarIndices);
  atualizarIndicesRef.current = cofreAberto.atualizarIndices;
  const informarErroRef = useRef(cofreAberto.informarErro);
  informarErroRef.current = cofreAberto.informarErro;
  const atualizacaoEmCursoRef = useRef(false);
  const repetirAtualizacaoRef = useRef(false);
  const temporizadorAvisoRef = useRef<number | undefined>(undefined);
  const desfazendoRef = useRef(false);

  useEffect(() => {
    obterMetadadosNotas().then(setMetadados).catch(() => {});
  }, [cofreAberto.pastaDoCofre]);

  /** Abre uma nota dentro do painel translúcido sobreposto ao universo. */
  function abrirNota(caminhoDaNota: string) {
    setCaminhoDaNotaAberta(caminhoDaNota);
    setTelaSobreposta("arquivos");
  }

  /** Cria a nota solicitada na raiz da pasta selecionada e abre para leitura/edição. */
  async function criarNota(nomeDigitado: string) {
    if (!cofreAberto.pastaDoCofre) return;
    const caminhoCriado = await criarNovaNotaNaPastaPadrao(cofreAberto.pastaDoCofre, nomeDigitado);
    await cofreAberto.atualizarIndices();
    setVersaoDaAtualizacao((versao) => versao + 1);
    abrirNota(caminhoCriado);
  }

  /** Resolve wikilinks e links `.md` relativos, criando a nota alvo quando necessário. */
  async function abrirWikilink(alvoDoLink: string) {
    if (!cofreAberto.pastaDoCofre) return;
    try {
      const caminhoEncontrado = await abrirOuCriarNotaPeloLink(
        cofreAberto.pastaDoCofre,
        alvoDoLink,
        caminhoDaNotaAberta,
      );
      await cofreAberto.atualizarIndices();
      setVersaoDaAtualizacao((versao) => versao + 1);
      abrirNota(caminhoEncontrado);
    } catch (erro) {
      cofreAberto.informarErro(`Não foi possível abrir "${nomeDaNotaNoAlvo(alvoDoLink)}": ${String(erro)}`);
    }
  }

  /** Atualiza notas, árvore, metadados e universo após alterações internas ou externas no disco. */
  const atualizarTudo = useCallback(async () => {
    if (atualizacaoEmCursoRef.current) {
      repetirAtualizacaoRef.current = true;
      return;
    }
    atualizacaoEmCursoRef.current = true;
    try {
      const notasAtualizadas = await atualizarIndicesRef.current();
      const notaAberta = caminhoNotaAbertaRef.current;
      if (
        notaAberta &&
        !notasAtualizadas.some(
          (nota) => normalizarCaminhoComparacao(nota.caminho) === normalizarCaminhoComparacao(notaAberta),
        )
      ) {
        setCaminhoDaNotaAberta(null);
      }
      setMetadados(await obterMetadadosNotas());
      setVersaoDaAtualizacao((versao) => versao + 1);
      informarErroRef.current(null);
    } catch (erro) {
      informarErroRef.current(String(erro));
    } finally {
      atualizacaoEmCursoRef.current = false;
      if (repetirAtualizacaoRef.current) {
        repetirAtualizacaoRef.current = false;
        void atualizarTudo();
      }
    }
  }, []);

  useEffect(() => {
    return assinarAlteracoesExternas(cofreAberto.pastaDoCofre, () => void atualizarTudo());
  }, [cofreAberto.pastaDoCofre, atualizarTudo]);

  const mostrarAvisoDesfazer = useCallback((mensagem: string) => {
    window.clearTimeout(temporizadorAvisoRef.current);
    setAvisoDesfazer(mensagem);
    temporizadorAvisoRef.current = window.setTimeout(() => setAvisoDesfazer(null), 2600);
  }, []);

  useEffect(() => {
    if (!cofreAberto.pastaDoCofre) return;
    function aoPressionarCtrlZ(evento: KeyboardEvent) {
      if (!(evento.ctrlKey || evento.metaKey) || evento.shiftKey || evento.altKey) return;
      if (evento.key.toLowerCase() !== "z") return;
      if (ehElementoDeTextoEditavel(evento.target) || ehElementoDeTextoEditavel(document.activeElement)) return;
      if (desfazendoRef.current) return;

      evento.preventDefault();
      desfazendoRef.current = true;
      void desfazerUltimaAlteracao()
        .then(async (resultado) => {
          if (!resultado.desfeito) {
            mostrarAvisoDesfazer("Nada para desfazer.");
            return;
          }
          const abertaAtual = caminhoNotaAbertaRef.current;
          if (
            resultado.caminhoRemovido &&
            abertaAtual &&
            normalizarCaminhoComparacao(abertaAtual) === normalizarCaminhoComparacao(resultado.caminhoRemovido)
          ) {
            setCaminhoDaNotaAberta(resultado.caminhoSelecionado ?? null);
          } else if (resultado.caminhoSelecionado && telaSobrepostaRef.current === "arquivos") {
            setCaminhoDaNotaAberta(resultado.caminhoSelecionado);
          }
          await atualizarTudo();
          mostrarAvisoDesfazer(`Desfeito: ${resultado.descricao}`);
        })
        .catch((erro) => {
          informarErroRef.current(`Não foi possível desfazer: ${String(erro)}`);
        })
        .finally(() => {
          desfazendoRef.current = false;
        });
    }

    window.addEventListener("keydown", aoPressionarCtrlZ);
    return () => {
      window.removeEventListener("keydown", aoPressionarCtrlZ);
      window.clearTimeout(temporizadorAvisoRef.current);
    };
  }, [cofreAberto.pastaDoCofre, atualizarTudo, mostrarAvisoDesfazer]);

  async function alternarMarcador(caminho: string) {
    try {
      setMetadados(await alternarMarcadorNota(caminho));
    } catch (erro) {
      cofreAberto.informarErro(String(erro));
    }
  }

  async function definirCor(caminho: string, cor: string | null) {
    try {
      setMetadados(await definirCorNota(caminho, cor));
    } catch (erro) {
      cofreAberto.informarErro(String(erro));
    }
  }

  /** Fecha a tela sobreposta e atualiza as estrelas do grafo caso notas tenham sido editadas. */
  function fecharSobreposicao() {
    setTelaSobreposta(null);
    if (cofreAberto.pastaDoCofre) void atualizarTudo();
  }

  if (cofreAberto.carregandoInicio) {
    return (
      <main className="tela-cheia">
        <p className="suave">Abrindo universo…</p>
      </main>
    );
  }

  const pastaDoCofre = cofreAberto.pastaDoCofre;
  const arvoreDoCofre = cofreAberto.arvoreDoCofre;
  const nomeDoCofre = pastaDoCofre ? pastaDoCofre.split(/[\\/]/).filter(Boolean).pop() ?? pastaDoCofre : null;

  return (
    <div className="app-universo">
      {cofreAberto.mensagemDeErro && !telaSobreposta && (
        <p role="alert" className="erro faixa universo-alerta-erro">
          {cofreAberto.mensagemDeErro}
        </p>
      )}

      <Suspense fallback={<main className="tela-cheia"><p className="suave">Gerando universo…</p></main>}>
        <TelaDoGrafoSobDemanda
          pastaDoCofre={pastaDoCofre}
          nomeDoCofre={nomeDoCofre}
          versaoDaAtualizacao={versaoDaAtualizacao}
          sobreposicaoAberta={telaSobreposta !== null}
          coresPersonalizadas={metadados.cores}
          aoAbrirNota={abrirNota}
          aoAbrirTela={setTelaSobreposta}
          aoEscolherPasta={cofreAberto.escolherPasta}
        />
      </Suspense>

      {telaSobreposta && pastaDoCofre && arvoreDoCofre && nomeDoCofre && (
        <Suspense fallback={null}>
          <PainelSobrepostoSobDemanda
            telaAtiva={telaSobreposta}
            nomeDoCofre={nomeDoCofre}
            pastaDoCofre={pastaDoCofre}
            arvoreDoCofre={arvoreDoCofre}
            indiceDeNotas={cofreAberto.indiceDeNotas}
            caminhoDaNotaAberta={caminhoDaNotaAberta}
            versaoDaAtualizacao={versaoDaAtualizacao}
            metadados={metadados}
            mensagemDeErro={cofreAberto.mensagemDeErro}
            aoMudarTela={setTelaSobreposta}
            aoFechar={fecharSobreposicao}
            aoAbrirNota={abrirNota}
            aoVoltarParaLista={() => setCaminhoDaNotaAberta(null)}
            aoCriarNota={criarNota}
            aoClicarNoWikilink={abrirWikilink}
            aoAtualizar={atualizarTudo}
            aoTrocarPasta={cofreAberto.escolherPasta}
            aoAlternarMarcador={(caminho) => void alternarMarcador(caminho)}
            aoDefinirCor={(caminho, cor) => void definirCor(caminho, cor)}
          />
        </Suspense>
      )}
      {avisoDesfazer && (
        <div role="status" aria-live="polite" className="universo-aviso-desfazer">
          {avisoDesfazer}
        </div>
      )}
    </div>
  );
}
