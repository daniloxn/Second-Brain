// Orquestra a cena WebGL 3D do universo: câmera livre em todas as dimensões, pós-processamento
// com bloom realista, raycasting de estrelas e transição suave até notas buscadas.

import {
  ACESFilmicToneMapping,
  Color,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { criarPaletaEstelar } from "./aparenciaDoUniverso";
import { criarBuracoNegro3D } from "./buracoNegro3D";
import type { GrafoDoCofre } from "./contratoGrafo";
import { criarCorposCelestes3D } from "./corposCelestes3D";
import { criarCosmosFundo3D } from "./cosmosFundo3D";
import { criarEspacoTempo3D } from "./espacoTempo3D";
import { criarEstrelas3D } from "./estrelas3D";
import { criarLigacoes3D } from "./ligacoes3D";
import { criarRotulosDoUniverso } from "./rotulosDoUniverso";

export interface OuvintesDoUniverso {
  aoPassarSobreEstrela: (indice: number | null, x: number, y: number) => void;
  aoSelecionarEstrela: (indice: number | null) => void;
  aoAbrirEstrela: (indice: number) => void;
}

export interface EstadoCameraUniverso {
  posicao: [number, number, number];
  alvo: [number, number, number];
  pausado: boolean;
  tempoAnimacao: number;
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

const POSICAO_INICIAL_CAMERA = new Vector3(0, 58, 168);
const TOLERANCIA_DE_CLIQUE_PX = 6;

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
  cena.background = new Color(0x040509);

  const camera = new PerspectiveCamera(52, largura / altura, 0.5, 2200);
  if (estadoInicial) {
    camera.position.set(...estadoInicial.posicao);
  } else {
    camera.position.copy(POSICAO_INICIAL_CAMERA);
  }

  const renderizador = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderizador.setPixelRatio(razaoPixel);
  renderizador.setSize(largura, altura);
  renderizador.toneMapping = ACESFilmicToneMapping;
  renderizador.toneMappingExposure = 1.12;
  recipiente.appendChild(renderizador.domElement);

  const compositor = new EffectComposer(renderizador);
  compositor.setPixelRatio(razaoPixel);
  compositor.setSize(largura, altura);
  compositor.addPass(new RenderPass(cena, camera));
  const bloom = new UnrealBloomPass(new Vector2(largura, altura), 0.36, 0.42, 0.66);
  compositor.addPass(bloom);
  compositor.addPass(new OutputPass());

  const controles = new OrbitControls(camera, renderizador.domElement);
  controles.enableDamping = true;
  controles.dampingFactor = 0.055;
  controles.rotateSpeed = 0.72;
  controles.zoomSpeed = 0.95;
  controles.panSpeed = 0.75;
  controles.screenSpacePanning = true;
  controles.minPolarAngle = 0.04;
  controles.maxPolarAngle = Math.PI - 0.04;
  controles.minDistance = 12;
  controles.maxDistance = Math.max(grafo.volume.raio * 3.8, 420);
  controles.autoRotateSpeed = 0.24;
  if (estadoInicial) {
    controles.target.set(...estadoInicial.alvo);
    controles.update();
  }

  let pausado = estadoInicial ? estadoInicial.pausado : window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  controles.autoRotate = !pausado;

  const pastas = [...new Set(grafo.nos.map((no) => no.pasta))].sort();
  const paleta = criarPaletaEstelar(pastas);
  const cosmos = criarCosmosFundo3D(grafo.volume);
  const buracoNegro = criarBuracoNegro3D(grafo.volume);
  const espacoTempo = criarEspacoTempo3D(grafo.volume);
  const estrelas = criarEstrelas3D(grafo, paleta);
  const corposCelestes = criarCorposCelestes3D(grafo);
  const ligacoes = criarLigacoes3D(grafo);
  const rotulos = criarRotulosDoUniverso(recipiente, grafo);

  cena.add(
    ...cosmos.objetos,
    ...buracoNegro.objetos,
    ...espacoTempo.objetos,
    ligacoes.linhasDasLigacoes,
    estrelas.pontosDasEstrelas,
    corposCelestes.grupo,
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

  function sincronizarDestaques() {
    const ativo = indiceSobPonteiro ?? indiceSelecionado;
    const vizinhos = ativo !== null ? mapaDeVizinhos[ativo] : new Set<number>();
    estrelas.atualizarDestaques(ativo, vizinhos, buscaAtiva, indicesEncontrados);
    corposCelestes.atualizarDestaques(ativo, vizinhos, buscaAtiva, indicesEncontrados);
    ligacoes.atualizarDestaques(ativo, buscaAtiva, indicesEncontrados);
  }

  let destinoAlvo: Vector3 | null = null;
  let destinoCamera: Vector3 | null = null;

  controles.addEventListener("start", () => {
    controles.autoRotate = false;
    destinoAlvo = null;
    destinoCamera = null;
  });

  function mudarDistancia(fator: number) {
    destinoAlvo = null;
    destinoCamera = null;
    const deslocamento = camera.position.clone().sub(controles.target);
    const novaDistancia = Math.min(Math.max(deslocamento.length() * fator, controles.minDistance), controles.maxDistance);
    camera.position.copy(controles.target).add(deslocamento.setLength(novaDistancia));
  }

  function reiniciarVista() {
    destinoAlvo = new Vector3(0, 0, 0);
    destinoCamera = POSICAO_INICIAL_CAMERA.clone();
    controles.autoRotate = !pausado;
  }

  function focarEstrela(indice: number) {
    const no = grafo.nos[indice];
    if (!no) return;
    const alvo = new Vector3(...no.posicao);
    const direcao = alvo.lengthSq() > 0.01 ? alvo.clone().normalize() : new Vector3(0, 0.3, 1).normalize();
    destinoAlvo = alvo;
    destinoCamera = alvo.clone().addScaledVector(direcao, 38).add(new Vector3(0, 14, 0));
    controles.autoRotate = false;
  }

  const observador = new ResizeObserver(() => {
    const novaLargura = Math.max(recipiente.clientWidth, 1);
    const novaAltura = Math.max(recipiente.clientHeight, 1);
    camera.aspect = novaLargura / novaAltura;
    camera.updateProjectionMatrix();
    renderizador.setSize(novaLargura, novaAltura);
    compositor.setSize(novaLargura, novaAltura);
    bloom.setSize(novaLargura, novaAltura);
  });
  observador.observe(recipiente);

  const raio = new Raycaster();
  raio.params.Points.threshold = 3.2;
  const pontoTela = new Vector2();

  function estrelaSobPonteiro(evento: MouseEvent): number | null {
    const retangulo = renderizador.domElement.getBoundingClientRect();
    pontoTela.set(
      ((evento.clientX - retangulo.left) / retangulo.width) * 2 - 1,
      -((evento.clientY - retangulo.top) / retangulo.height) * 2 + 1,
    );
    raio.setFromCamera(pontoTela, camera);
    const acertosCorpos = raio.intersectObjects(corposCelestes.objetosRaycast, false);
    const acertoCorpo = acertosCorpos[0]?.object?.userData?.indiceDaNota;
    if (typeof acertoCorpo === "number") return acertoCorpo;

    const acertos = raio.intersectObject(estrelas.pontosDasEstrelas);
    for (const acerto of acertos) {
      if (acerto.index === undefined) continue;
      // Ignora estrelas cujo ponto está oculto por ser mini planeta 3D.
      const tamanhoNoPonto = estrelas.pontosDasEstrelas.geometry.getAttribute("tamanho").getX(acerto.index);
      if (tamanhoNoPonto > 0.01) return acerto.index;
    }
    return null;
  }

  let pontoInicialClique: { x: number; y: number } | null = null;
  const tela = renderizador.domElement;

  function aoMover(evento: PointerEvent) {
    const encontrado = estrelaSobPonteiro(evento);
    tela.style.cursor = encontrado === null ? "grab" : "pointer";
    if (encontrado !== indiceSobPonteiro) {
      indiceSobPonteiro = encontrado;
      sincronizarDestaques();
    }
    controles.autoRotate = !pausado && encontrado === null && indiceSelecionado === null;
    const ret = tela.getBoundingClientRect();
    ouvintes.aoPassarSobreEstrela(encontrado, evento.clientX - ret.left, evento.clientY - ret.top);
  }

  function aoSair() {
    indiceSobPonteiro = null;
    sincronizarDestaques();
    ouvintes.aoPassarSobreEstrela(null, 0, 0);
  }

  function aoPressionar(evento: PointerEvent) {
    if (evento.button === 0) pontoInicialClique = { x: evento.clientX, y: evento.clientY };
  }

  function aoSoltar(evento: PointerEvent) {
    if (!pontoInicialClique) return;
    const deslocado = Math.hypot(evento.clientX - pontoInicialClique.x, evento.clientY - pontoInicialClique.y);
    pontoInicialClique = null;
    if (deslocado > TOLERANCIA_DE_CLIQUE_PX) return;
    const encontrado = estrelaSobPonteiro(evento);
    indiceSelecionado = encontrado;
    sincronizarDestaques();
    ouvintes.aoSelecionarEstrela(encontrado);
  }

  function aoDuploClique(evento: MouseEvent) {
    const encontrado = estrelaSobPonteiro(evento);
    if (encontrado !== null) ouvintes.aoAbrirEstrela(encontrado);
  }

  tela.addEventListener("pointermove", aoMover);
  tela.addEventListener("pointerleave", aoSair);
  tela.addEventListener("pointerdown", aoPressionar);
  tela.addEventListener("pointerup", aoSoltar);
  tela.addEventListener("dblclick", aoDuploClique);

  let tempoAnimacao = estadoInicial ? estadoInicial.tempoAnimacao : 0;
  let quadroAnterior = performance.now();
  let idQuadro = 0;

  function desenharQuadro() {
    idQuadro = requestAnimationFrame(desenharQuadro);
    const agora = performance.now();
    const delta = Math.min((agora - quadroAnterior) / 1000, 0.05);
    quadroAnterior = agora;
    if (!pausado) tempoAnimacao += delta;

    if (destinoAlvo && destinoCamera) {
      const suavizacao = 1 - Math.exp(-delta * 5.2);
      controles.target.lerp(destinoAlvo, suavizacao);
      camera.position.lerp(destinoCamera, suavizacao);
      if (controles.target.distanceTo(destinoAlvo) < 0.15 && camera.position.distanceTo(destinoCamera) < 0.25) {
        destinoAlvo = null;
        destinoCamera = null;
      }
    }

    controles.update(delta);
    cosmos.animar(tempoAnimacao);
    buracoNegro.animar(tempoAnimacao);
    espacoTempo.animar(tempoAnimacao);
    estrelas.animar(tempoAnimacao);
    corposCelestes.animar(tempoAnimacao);
    ligacoes.animar(tempoAnimacao);
    compositor.render();
    rotulos.atualizar(camera, recipiente.clientWidth, recipiente.clientHeight);
  }
  desenharQuadro();

  return {
    aproximar: () => mudarDistancia(0.78),
    afastar: () => mudarDistancia(1.28),
    reiniciarVista,
    focarEstrela,
    alternarPausa() {
      pausado = !pausado;
      controles.autoRotate = !pausado && indiceSelecionado === null;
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
      posicao: [camera.position.x, camera.position.y, camera.position.z],
      alvo: [controles.target.x, controles.target.y, controles.target.z],
      pausado,
      tempoAnimacao,
    }),
    destruir() {
      cancelAnimationFrame(idQuadro);
      observador.disconnect();
      tela.removeEventListener("pointermove", aoMover);
      tela.removeEventListener("pointerleave", aoSair);
      tela.removeEventListener("pointerdown", aoPressionar);
      tela.removeEventListener("pointerup", aoSoltar);
      tela.removeEventListener("dblclick", aoDuploClique);
      controles.dispose();
      cosmos.destruir();
      buracoNegro.destruir();
      espacoTempo.destruir();
      estrelas.destruir();
      corposCelestes.destruir();
      ligacoes.destruir();
      rotulos.destruir();
      compositor.dispose();
      renderizador.dispose();
      tela.remove();
    },
  };
}
