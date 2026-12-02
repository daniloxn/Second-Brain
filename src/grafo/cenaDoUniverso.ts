// Orquestra a cena WebGL 3D do universo: câmera livre em todas as dimensões, pós-processamento
// com bloom realista, raycasting de estrelas e transição suave até notas buscadas.

import {
  ACESFilmicToneMapping,
  Color,
  Group,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { criarPaletaEstelar } from "./aparenciaDoUniverso";
import { criarBuracoNegro3D } from "./buracoNegro3D";
import { criarCameraDoUniverso, type VistaDoUniverso } from "./cameraDoUniverso";
import type { GrafoDoCofre } from "./contratoGrafo";
import { criarCorposCelestes3D } from "./corposCelestes3D";
import { criarCosmosFundo3D } from "./cosmosFundo3D";
import { criarEspacoTempo3D } from "./espacoTempo3D";
import { criarEstrelas3D } from "./estrelas3D";
import { criarLigacoes3D } from "./ligacoes3D";
import { escutarPonteiroDoUniverso, type OuvintesDoUniverso } from "./ponteiroDoUniverso";
import { criarRastrosOrbitais3D } from "./rastrosOrbitais3D";
import { criarRotulosDoUniverso } from "./rotulosDoUniverso";

export interface EstadoCameraUniverso extends VistaDoUniverso {
  pausado: boolean;
  tempoAnimacao: number;
  tempoOrbita: number;
}

export interface CenaDoUniverso {
  aproximar: () => void;
  afastar: () => void;
  reiniciarVista: () => void;
  focarEstrela: (indice: number) => void;
  alternarPausa: () => boolean;
  estaPausado: () => boolean;
  definirTitulosVisiveis: (visivel: boolean) => void;
  atualizarCores: (coresPersonalizadas: Record<string, string>) => void;
  aplicarFiltroDeBusca: (termo: string, indiceSelecionado: number | null) => void;
  obterEstadoDaCamera: () => EstadoCameraUniverso;
  destruir: () => void;
}

/** Monta e anima a cena 3D completa dentro do contêiner informado. */
export function criarCenaDoUniverso(
  recipiente: HTMLElement,
  grafo: GrafoDoCofre,
  ouvintes: OuvintesDoUniverso,
  estadoInicial?: EstadoCameraUniverso | null,
): CenaDoUniverso {
  const largura = Math.max(recipiente.clientWidth, 1);
  const altura = Math.max(recipiente.clientHeight, 1);
  const razaoPixel = Math.min(window.devicePixelRatio || 1, 2);

  const cena = new Scene();
  cena.background = new Color(getComputedStyle(recipiente).getPropertyValue("--universo-vazio").trim() || "#08090e");

  const renderizador = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderizador.setPixelRatio(razaoPixel);
  renderizador.setSize(largura, altura);
  renderizador.toneMapping = ACESFilmicToneMapping;
  renderizador.toneMappingExposure = 1.12;
  recipiente.appendChild(renderizador.domElement);
  const tela = renderizador.domElement;
  const navegacao = criarCameraDoUniverso(tela, largura / altura, grafo.volume.raio, estadoInicial);
  const camera = navegacao.camera;

  const compositor = new EffectComposer(renderizador);
  compositor.setPixelRatio(razaoPixel);
  compositor.setSize(largura, altura);
  compositor.addPass(new RenderPass(cena, camera));
  const bloom = new UnrealBloomPass(new Vector2(largura, altura), 0.28, 0.37, 0.7);
  compositor.addPass(bloom);
  const saidaDoCompositor = new OutputPass();
  compositor.addPass(saidaDoCompositor);

  let pausado = estadoInicial ? estadoInicial.pausado : window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const pastas = [...new Set(grafo.nos.map((no) => no.pasta))].sort();
  const paleta = criarPaletaEstelar(pastas);
  const cosmos = criarCosmosFundo3D(grafo.volume);
  const buracoNegro = criarBuracoNegro3D(grafo.volume);
  const espacoTempo = criarEspacoTempo3D(grafo.volume);
  const estrelas = criarEstrelas3D(grafo, paleta);
  const corposCelestes = criarCorposCelestes3D(grafo);
  const ligacoes = criarLigacoes3D(grafo);
  const rastrosOrbitais = criarRastrosOrbitais3D(grafo.volume);
  const rotulos = criarRotulosDoUniverso(recipiente, grafo);

  // A mesma transformação mantém o desenho, os títulos e a seleção alinhados.
  const constelacoes = new Group();
  constelacoes.add(ligacoes.linhasDasLigacoes, estrelas.pontosDasEstrelas, corposCelestes.grupo);
  cena.add(
    ...cosmos.objetos,
    ...buracoNegro.objetos,
    ...espacoTempo.objetos,
    rastrosOrbitais.grupo,
    constelacoes,
  );

  // Mapa rápido de vizinhos para iluminar constelações ligadas ao passar ou selecionar.
  const mapaDeVizinhos = grafo.nos.map(() => new Set<number>());
  grafo.ligacoes.forEach((ligacao) => {
    mapaDeVizinhos[ligacao.origem].add(ligacao.destino);
    mapaDeVizinhos[ligacao.destino].add(ligacao.origem);
  });

  let buscaAtiva = false;
  let indicesEncontrados = new Set<number>();
  let indiceSelecionado: number | null = null;
  let indiceSobPonteiro: number | null = null;

  /** Aplica o mesmo destaque às estrelas, aos planetas e às ligações reais. */
  function sincronizarDestaques() {
    const ativo = indiceSobPonteiro ?? indiceSelecionado;
    const vizinhos = ativo !== null ? mapaDeVizinhos[ativo] : new Set<number>();
    estrelas.atualizarDestaques(ativo, vizinhos, buscaAtiva, indicesEncontrados);
    corposCelestes.atualizarDestaques(ativo, vizinhos, buscaAtiva, indicesEncontrados);
    ligacoes.atualizarDestaques(ativo, buscaAtiva, indicesEncontrados);
  }

  /** Mira a estrela pelas coordenadas da órbita que está em exibição. */
  function focarEstrela(indice: number) {
    const no = grafo.nos[indice];
    if (!no) return;
    navegacao.focarPosicao(constelacoes.localToWorld(new Vector3(...no.posicao)));
  }

  const observador = new ResizeObserver(() => {
    const novaLargura = Math.max(recipiente.clientWidth, 1);
    const novaAltura = Math.max(recipiente.clientHeight, 1);
    navegacao.redimensionar(novaLargura / novaAltura);
    renderizador.setSize(novaLargura, novaAltura);
    compositor.setSize(novaLargura, novaAltura);
  });
  observador.observe(recipiente);

  const pararDeEscutarPonteiro = escutarPonteiroDoUniverso({
    tela,
    camera,
    estrelas,
    corposCelestes,
    estaNavegando: navegacao.estaNavegando,
    ouvintes: {
      aoPassarSobreEstrela(indice, x, y) {
        if (indice !== indiceSobPonteiro) {
          indiceSobPonteiro = indice;
          sincronizarDestaques();
        }
        ouvintes.aoPassarSobreEstrela(indice, x, y);
      },
      aoSelecionarEstrela(indice) {
        indiceSelecionado = indice;
        sincronizarDestaques();
        ouvintes.aoSelecionarEstrela(indice);
      },
      aoAbrirEstrela: ouvintes.aoAbrirEstrela,
    },
  });

  let tempoAnimacao = estadoInicial ? estadoInicial.tempoAnimacao : 0;
  let tempoOrbita = estadoInicial?.tempoOrbita ?? 0;
  let quadroAnterior = performance.now();
  let idQuadro = 0;

  /** Avança a órbita independente da câmera e projeta os rótulos nas posições desenhadas. */
  function desenharQuadro() {
    idQuadro = requestAnimationFrame(desenharQuadro);
    const agora = performance.now();
    const delta = Math.min((agora - quadroAnterior) / 1000, 0.05);
    quadroAnterior = agora;
    if (!pausado) tempoAnimacao += delta;
    const interagindoComCena = navegacao.estaNavegando() || navegacao.estaEmTransicao()
      || indiceSobPonteiro !== null || indiceSelecionado !== null;
    if (!pausado && !interagindoComCena) {
      tempoOrbita += delta;
    }
    constelacoes.rotation.y = tempoOrbita * 0.055;

    navegacao.atualizar(delta);
    cosmos.animar(tempoAnimacao);
    buracoNegro.animar(tempoAnimacao);
    espacoTempo.animar(tempoAnimacao);
    estrelas.animar(tempoAnimacao);
    corposCelestes.animar(tempoAnimacao);
    ligacoes.animar(tempoAnimacao);
    rastrosOrbitais.animar(tempoOrbita);
    compositor.render();
    rotulos.atualizar(camera, constelacoes.matrixWorld, recipiente.clientWidth, recipiente.clientHeight);
  }
  desenharQuadro();

  return {
    aproximar: () => navegacao.mudarDistancia(0.78),
    afastar: () => navegacao.mudarDistancia(1.28),
    reiniciarVista: navegacao.reiniciarVista,
    focarEstrela,
    alternarPausa() {
      pausado = !pausado;
      return pausado;
    },
    estaPausado: () => pausado,
    definirTitulosVisiveis: (visivel) => rotulos.definirVisivel(visivel),
    atualizarCores(coresPersonalizadas) {
      estrelas.atualizarCores(coresPersonalizadas);
      corposCelestes.atualizarCores(coresPersonalizadas);
    },
    aplicarFiltroDeBusca(termo, selecionado) {
      const textoLimpo = termo.trim().toLocaleLowerCase();
      buscaAtiva = textoLimpo.length > 0;
      indicesEncontrados = new Set(
        buscaAtiva
          ? grafo.nos.map((no, i) => (no.nome.toLocaleLowerCase().includes(textoLimpo) ? i : -1)).filter((i) => i >= 0)
          : [],
      );
      indiceSelecionado = selecionado;
      sincronizarDestaques();
    },
    obterEstadoDaCamera: () => ({
      ...navegacao.obterVista(),
      pausado,
      tempoAnimacao,
      tempoOrbita,
    }),
    destruir() {
      cancelAnimationFrame(idQuadro);
      observador.disconnect();
      pararDeEscutarPonteiro();
      navegacao.destruir();
      cosmos.destruir();
      buracoNegro.destruir();
      espacoTempo.destruir();
      estrelas.destruir();
      corposCelestes.destruir();
      ligacoes.destruir();
      rastrosOrbitais.destruir();
      rotulos.destruir();
      bloom.dispose();
      saidaDoCompositor.dispose();
      compositor.dispose();
      renderizador.dispose();
      tela.remove();
    },
  };
}
