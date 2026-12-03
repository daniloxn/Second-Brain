// Orquestra a cena WebGL 3D do universo: câmera livre em todas as dimensões, raycasting de estrelas
// e transição suave até notas buscadas. O renderizador e o bloom ficam em renderizadorDoUniverso.ts.

import { Color, Group, Quaternion, Scene, Vector3 } from "three";
import { criarPaletaEstelar } from "./aparenciaDoUniverso";
import { criarBuracoNegro3D } from "./buracoNegro3D";
import { criarCameraDoUniverso, type VistaDoUniverso } from "./cameraDoUniverso";
import type { GrafoDoCofre } from "./contratoGrafo";
import { criarCosmosFundo3D } from "./cosmosFundo3D";
import { criarEspacoTempo3D } from "./espacoTempo3D";
import { criarEstrelas3D } from "./estrelas3D";
import { criarLigacoes3D } from "./ligacoes3D";
import { escutarPonteiroDoUniverso, type OuvintesDoUniverso } from "./ponteiroDoUniverso";
import { criarRastrosOrbitais3D } from "./rastrosOrbitais3D";
import { criarRenderizadorDoUniverso } from "./renderizadorDoUniverso";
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
  const cena = new Scene();
  cena.background = new Color(getComputedStyle(recipiente).getPropertyValue("--universo-vazio").trim() || "#08090e");
  const buracoNegro = criarBuracoNegro3D(grafo.volume);

  const renderizador = criarRenderizadorDoUniverso({
    cena,
    largura,
    altura,
    desenharAntesDaCena: buracoNegro.renderizarCampo,
    redimensionarAntesDaCena: buracoNegro.redimensionar,
  });
  const tela = renderizador.tela;
  recipiente.appendChild(tela);
  const navegacao = criarCameraDoUniverso(tela, largura / altura, grafo.volume.raio, estadoInicial);
  const camera = navegacao.camera;

  let pausado = estadoInicial ? estadoInicial.pausado : window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const pastas = [...new Set(grafo.nos.map((no) => no.pasta))].sort();
  const paleta = criarPaletaEstelar(pastas);
  const cosmos = criarCosmosFundo3D(grafo.volume);
  const espacoTempo = criarEspacoTempo3D(grafo.volume);
  const estrelas = criarEstrelas3D(grafo, paleta);
  const ligacoes = criarLigacoes3D(grafo);
  const rastrosOrbitais = criarRastrosOrbitais3D(grafo.volume);
  const rotulos = criarRotulosDoUniverso(recipiente, grafo);

  // A mesma transformação mantém o desenho, os títulos e a seleção alinhados.
  const constelacoes = new Group();
  constelacoes.add(ligacoes.linhasDasLigacoes, estrelas.pontosDasEstrelas);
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

  // Com a órbita pausada a imagem só muda se a câmera ou algum destaque mudar; fora disso o quadro é pulado.
  let precisaRedesenhar = true;
  const posicaoDoUltimoDesenho = new Vector3();
  const rotacaoDoUltimoDesenho = new Quaternion();

  /** Indica se o quadro atual mostraria a mesma imagem do último desenho. */
  function quadroIgualAoAnterior(): boolean {
    return pausado && !precisaRedesenhar
      && camera.position.equals(posicaoDoUltimoDesenho) && camera.quaternion.equals(rotacaoDoUltimoDesenho);
  }

  /** Aplica o mesmo destaque às estrelas e às ligações reais. */
  function sincronizarDestaques() {
    precisaRedesenhar = true;
    const ativo = indiceSobPonteiro ?? indiceSelecionado;
    const vizinhos = ativo !== null ? mapaDeVizinhos[ativo] : new Set<number>();
    estrelas.atualizarDestaques(ativo, vizinhos, buscaAtiva, indicesEncontrados);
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
    renderizador.redimensionar(novaLargura, novaAltura);
    precisaRedesenhar = true;
  });
  observador.observe(recipiente);

  const pararDeEscutarPonteiro = escutarPonteiroDoUniverso({
    tela,
    camera,
    estrelas,
    estaNavegando: navegacao.estaNavegando,
    ouvintes: {
      aoPassarSobreAlvo(alvo, x, y) {
        const novoIndice = alvo?.tipo === "estrela" ? alvo.indice : null;
        if (novoIndice !== indiceSobPonteiro) {
          indiceSobPonteiro = novoIndice;
          sincronizarDestaques();
        }
        buracoNegro.definirDestaque(alvo?.tipo === "buraco-negro");
        precisaRedesenhar = true;
        ouvintes.aoPassarSobreAlvo(alvo, x, y);
      },
      aoSelecionarEstrela(indice) {
        indiceSelecionado = indice;
        sincronizarDestaques();
        ouvintes.aoSelecionarEstrela(indice);
      },
      aoAbrirEstrela: ouvintes.aoAbrirEstrela,
      aoAbrirHome: ouvintes.aoAbrirHome,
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
    // Mantém a órbita ativa ao girar a câmera; pausa apenas no foco automático, hover ou seleção de estrela.
    const interagindoComCena = navegacao.estaEmTransicao()
      || indiceSobPonteiro !== null || indiceSelecionado !== null;
    if (!pausado && !interagindoComCena) {
      tempoOrbita += delta;
    }
    constelacoes.rotation.y = tempoOrbita * 0.055;

    navegacao.atualizar(delta);
    if (quadroIgualAoAnterior()) return;
    precisaRedesenhar = false;
    posicaoDoUltimoDesenho.copy(camera.position);
    rotacaoDoUltimoDesenho.copy(camera.quaternion);

    cosmos.animar(tempoAnimacao);
    buracoNegro.animar(tempoAnimacao);
    espacoTempo.animar(tempoAnimacao);
    estrelas.animar(tempoAnimacao);
    ligacoes.animar(tempoAnimacao);
    rastrosOrbitais.animar(tempoOrbita);
    renderizador.desenhar(camera);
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
      precisaRedesenhar = true;
      return pausado;
    },
    estaPausado: () => pausado,
    definirTitulosVisiveis(visivel) {
      rotulos.definirVisivel(visivel);
      precisaRedesenhar = true;
    },
    atualizarCores(coresPersonalizadas) {
      estrelas.atualizarCores(coresPersonalizadas);
      precisaRedesenhar = true;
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
      ligacoes.destruir();
      rastrosOrbitais.destruir();
      rotulos.destruir();
      renderizador.destruir();
    },
  };
}
