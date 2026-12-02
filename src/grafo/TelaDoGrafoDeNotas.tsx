// Tela principal permanente do aplicativo: universo 3D com buraco negro (Home) e estrelas.
// Abre telas translúcidas por cima do cenário sem desmontar a cena WebGL.

import { useEffect, useRef, useState } from "react";
import { FolderOpen } from "lucide-react";
import { CartaoDaEstrelaSelecionada } from "./CartaoDaEstrelaSelecionada";
import { buscarGrafoDoCofre } from "./chamadasGrafo";
import { criarCenaDoUniverso, type CenaDoUniverso, type EstadoCameraUniverso } from "./cenaDoUniverso";
import type { GrafoDoCofre } from "./contratoGrafo";
import { MenuFlutuanteDoUniverso } from "./MenuFlutuanteDoUniverso";
import type { AlvoDoUniverso } from "./ponteiroDoUniverso";
import type { TelaSobreposta } from "./PainelSobrepostoDoUniverso";
import "../estilos/grafo-universo.css";

interface Props {
  pastaDoCofre: string | null;
  nomeDoCofre: string | null;
  versaoDaAtualizacao: number;
  sobreposicaoAberta: boolean;
  coresPersonalizadas: Record<string, string>;
  aoAbrirNota: (caminhoDaNota: string) => void;
  aoAbrirTela: (tela: TelaSobreposta) => void;
  aoEscolherPasta: () => void;
}

type DicaDoUniverso =
  | { tipo: "estrela"; indice: number; x: number; y: number }
  | { tipo: "buraco-negro"; x: number; y: number };

const GRAFO_VAZIO: GrafoDoCofre = {
  nos: [],
  ligacoes: [],
  volume: { raio: 130, semiEspessura: 28, raioDoNucleo: 20 },
  truncado: false,
};

/** Renderiza o universo 3D como palco principal contínuo e coordena o popup único. */
export function TelaDoGrafoDeNotas({
  pastaDoCofre,
  nomeDoCofre,
  versaoDaAtualizacao,
  sobreposicaoAberta,
  coresPersonalizadas,
  aoAbrirNota,
  aoAbrirTela,
  aoEscolherPasta,
}: Props) {
  const [grafo, setGrafo] = useState<GrafoDoCofre | null>(pastaDoCofre ? null : GRAFO_VAZIO);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [estrelaSelecionada, setEstrelaSelecionada] = useState<number | null>(null);
  const [dica, setDica] = useState<DicaDoUniverso | null>(null);
  const [pausado, setPausado] = useState(false);

  const recipiente = useRef<HTMLDivElement>(null);
  const cenaRef = useRef<CenaDoUniverso | null>(null);
  const pastaAnteriorRef = useRef<string | null>(pastaDoCofre);
  const pastaAtualRef = useRef<string | null>(pastaDoCofre);
  pastaAtualRef.current = pastaDoCofre;
  const cameraAnteriorRef = useRef<EstadoCameraUniverso | null>(null);
  const estrelaSelecionadaRef = useRef<number | null>(estrelaSelecionada);
  estrelaSelecionadaRef.current = estrelaSelecionada;
  const grafoAtualRef = useRef<GrafoDoCofre | null>(grafo);
  grafoAtualRef.current = grafo;
  const aoAbrirNotaAtual = useRef(aoAbrirNota);
  aoAbrirNotaAtual.current = aoAbrirNota;
  const aoAbrirTelaAtual = useRef(aoAbrirTela);
  aoAbrirTelaAtual.current = aoAbrirTela;
  const aoEscolherPastaAtual = useRef(aoEscolherPasta);
  aoEscolherPastaAtual.current = aoEscolherPasta;

  useEffect(() => {
    if (!pastaDoCofre) {
      pastaAnteriorRef.current = null;
      cameraAnteriorRef.current = null;
      setGrafo(GRAFO_VAZIO);
      setEstrelaSelecionada(null);
      setErro(null);
      return;
    }
    const mesmaPasta = pastaAnteriorRef.current === pastaDoCofre;
    const caminhoSelecionadoAnterior =
      mesmaPasta && estrelaSelecionadaRef.current !== null
        ? grafoAtualRef.current?.nos[estrelaSelecionadaRef.current]?.caminho ?? null
        : null;
    if (!mesmaPasta) {
      pastaAnteriorRef.current = pastaDoCofre;
      cameraAnteriorRef.current = null;
    } else if (cenaRef.current) {
      cameraAnteriorRef.current = cenaRef.current.obterEstadoDaCamera();
    }

    let cancelado = false;
    buscarGrafoDoCofre()
      .then((resultado) => {
        if (cancelado) return;
        setGrafo(resultado);
        if (caminhoSelecionadoAnterior) {
          const indicePreservado = resultado.nos.findIndex((no) => no.caminho === caminhoSelecionadoAnterior);
          setEstrelaSelecionada(indicePreservado >= 0 ? indicePreservado : null);
        } else {
          setEstrelaSelecionada(null);
        }
        setErro(null);
      })
      .catch((falha) => {
        if (!cancelado) setErro(String(falha));
      });
    return () => {
      cancelado = true;
    };
  }, [pastaDoCofre, versaoDaAtualizacao]);

  useEffect(() => {
    const elemento = recipiente.current;
    if (!elemento || !grafo) return;

    try {
      const cena = criarCenaDoUniverso(
        elemento,
        grafo,
        {
          aoPassarSobreAlvo: (alvo: AlvoDoUniverso | null, x: number, y: number) => {
            if (!alvo) {
              setDica(null);
            } else if (alvo.tipo === "buraco-negro") {
              setDica({ tipo: "buraco-negro", x, y });
            } else {
              setDica({ tipo: "estrela", indice: alvo.indice, x, y });
            }
          },
          aoSelecionarEstrela: (indice) => setEstrelaSelecionada(indice),
          aoAbrirEstrela: (indice) => {
            const no = grafo.nos[indice];
            if (no) aoAbrirNotaAtual.current(no.caminho);
          },
          aoAbrirHome: () => {
            setDica(null);
            if (pastaAtualRef.current) aoAbrirTelaAtual.current("arquivos");
            else aoEscolherPastaAtual.current();
          },
        },
        cameraAnteriorRef.current,
      );
      cenaRef.current = cena;
      setPausado(cena.estaPausado());
      setErro(null);
    } catch (falha) {
      setErro(`Não foi possível iniciar o universo 3D: ${String(falha)}`);
    }

    return () => {
      if (cenaRef.current && pastaAnteriorRef.current) {
        cameraAnteriorRef.current = cenaRef.current.obterEstadoDaCamera();
      }
      cenaRef.current?.destruir();
      cenaRef.current = null;
      setDica(null);
    };
  }, [grafo]);

  useEffect(() => {
    cenaRef.current?.aplicarFiltroDeBusca(busca, estrelaSelecionada);
  }, [busca, estrelaSelecionada, grafo]);

  useEffect(() => {
    cenaRef.current?.atualizarCores(coresPersonalizadas);
  }, [coresPersonalizadas, grafo]);

  // Exibe os títulos acima do centro Home e das estrelas enquanto o usuário segura a tecla T.
  useEffect(() => {
    if (sobreposicaoAberta) {
      cenaRef.current?.definirTitulosVisiveis(false);
      return;
    }
    function ehCampoDeTexto(alvo: EventTarget | null): boolean {
      return alvo instanceof HTMLInputElement || alvo instanceof HTMLTextAreaElement || (alvo instanceof HTMLElement && alvo.isContentEditable);
    }
    function aoPressionar(evento: KeyboardEvent) {
      if (ehCampoDeTexto(evento.target)) return;
      if (evento.key.toLowerCase() === "t" && !evento.ctrlKey && !evento.metaKey && !evento.altKey) {
        cenaRef.current?.definirTitulosVisiveis(true);
      }
    }
    function aoSoltar(evento: KeyboardEvent) {
      if (evento.key.toLowerCase() === "t") cenaRef.current?.definirTitulosVisiveis(false);
    }
    function aoPerderFoco() {
      cenaRef.current?.definirTitulosVisiveis(false);
    }
    window.addEventListener("keydown", aoPressionar);
    window.addEventListener("keyup", aoSoltar);
    window.addEventListener("blur", aoPerderFoco);
    return () => {
      window.removeEventListener("keydown", aoPressionar);
      window.removeEventListener("keyup", aoSoltar);
      window.removeEventListener("blur", aoPerderFoco);
    };
  }, [sobreposicaoAberta]);

  function focarEstrela(indice: number) {
    setEstrelaSelecionada(indice);
    cenaRef.current?.focarEstrela(indice);
  }

  function aoTeclarNoUniverso(evento: React.KeyboardEvent<HTMLDivElement>) {
    if (sobreposicaoAberta || evento.target !== evento.currentTarget) return;
    if (evento.key === "+" || evento.key === "=") {
      evento.preventDefault();
      cenaRef.current?.aproximar();
    } else if (evento.key === "-") {
      evento.preventDefault();
      cenaRef.current?.afastar();
    } else if (evento.key === "Home" || evento.key === "r" || evento.key === "R") {
      evento.preventDefault();
      cenaRef.current?.reiniciarVista();
    } else if (evento.key === " ") {
      evento.preventDefault();
      setPausado(cenaRef.current?.alternarPausa() ?? false);
    }
  }

  const grafoSeguro = grafo ?? GRAFO_VAZIO;
  const noDaDica = dica?.tipo === "estrela" ? grafoSeguro.nos[dica.indice] : null;

  return (
    <div
      className="universo-tela-cheia"
      tabIndex={0}
      onKeyDown={aoTeclarNoUniverso}
      aria-label="Universo 3D das notas. Arraste para girar em todas as dimensões, role para aproximar e clique com o botão direito para mover."
    >
      <div ref={recipiente} className="universo-cena" />

      {!grafo && !erro && <p className="universo-estado">Gerando universo da pasta…</p>}
      {erro && <p role="alert" className="erro universo-estado">{erro}</p>}

      {!sobreposicaoAberta && !pastaDoCofre && !erro && (
        <div className="universo-vazio">
          <p>Escolha qualquer pasta com notas Markdown para gerar estrelas e conexões em 3D.</p>
          <button type="button" className="botao-acao" onClick={aoEscolherPasta}>
            <FolderOpen size={15} aria-hidden="true" />
            <span>Selecionar pasta</span>
          </button>
        </div>
      )}

      {!sobreposicaoAberta && pastaDoCofre && grafo && grafo.nos.length === 0 && !erro && (
        <div className="universo-vazio">
          <p>Nenhuma nota Markdown encontrada nesta pasta ainda.</p>
          <div className="universo-vazio-acoes">
            <button type="button" className="botao-acao" onClick={() => aoAbrirTela("arquivos")}>
              Abrir arquivos e notas
            </button>
            <button type="button" className="botao-secundario" onClick={aoEscolherPasta}>
              Trocar pasta
            </button>
          </div>
        </div>
      )}

      {!sobreposicaoAberta && dica && dica.tipo === "buraco-negro" && (
        <div className="universo-dica" style={{ left: dica.x + 16, top: dica.y + 16 }}>
          <strong>Home</strong>
          <span>{pastaDoCofre ? "Abrir notas e arquivos" : "Selecionar pasta"}</span>
        </div>
      )}

      {!sobreposicaoAberta && dica && dica.tipo === "estrela" && noDaDica && (
        <div className="universo-dica" style={{ left: dica.x + 16, top: dica.y + 16 }}>
          <strong>{noDaDica.nome}</strong>
          <span>
            {noDaDica.pasta || "Raiz da pasta"} · {noDaDica.conexoes}{" "}
            {noDaDica.conexoes === 1 ? "conexão" : "conexões"}
          </span>
        </div>
      )}

      {!sobreposicaoAberta && (
        <MenuFlutuanteDoUniverso
          nomeDoCofre={nomeDoCofre}
          nos={grafoSeguro.nos}
          quantidadeDeLigacoes={grafoSeguro.ligacoes.length}
          busca={busca}
          pausado={pausado}
          aoMudarBusca={setBusca}
          aoAbrirTela={aoAbrirTela}
          aoEscolherPasta={aoEscolherPasta}
          aoFocarEstrela={focarEstrela}
          aoAproximar={() => cenaRef.current?.aproximar()}
          aoAfastar={() => cenaRef.current?.afastar()}
          aoReiniciarVista={() => cenaRef.current?.reiniciarVista()}
          aoAlternarPausa={() => setPausado(cenaRef.current?.alternarPausa() ?? false)}
        />
      )}

      {!sobreposicaoAberta && estrelaSelecionada !== null && grafo && (
        <CartaoDaEstrelaSelecionada
          grafo={grafo}
          indiceSelecionado={estrelaSelecionada}
          aoFocarEstrela={focarEstrela}
          aoAbrirNota={aoAbrirNota}
          aoFechar={() => setEstrelaSelecionada(null)}
        />
      )}
    </div>
  );
}
