// Cria o renderizador WebGL e o pós-processamento (bloom) do universo e desenha um quadro completo.
// Não monta objetos da cena nem controla tempo ou câmera; só decide como e em que resolução desenhar.

import { ACESFilmicToneMapping, PerspectiveCamera, Vector2, WebGLRenderer, type Camera, type Scene } from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { razaoDePixelDoUniverso } from "./aparenciaDoUniverso";

export interface RenderizadorDoUniverso {
  tela: HTMLCanvasElement;
  desenhar: (camera: Camera) => void;
  redimensionar: (largura: number, altura: number) => void;
  destruir: () => void;
}

interface OpcoesDoRenderizadorDoUniverso {
  cena: Scene;
  largura: number;
  altura: number;
  /** Passo desenhado fora do compositor antes de cada quadro, com o tamanho do buffer em pixels físicos. */
  desenharAntesDaCena: (renderizador: WebGLRenderer, camera: Camera) => void;
  redimensionarAntesDaCena: (larguraEmPixels: number, alturaEmPixels: number) => void;
}

/** Monta o renderizador com bloom e devolve as operações de desenho e de tamanho. */
export function criarRenderizadorDoUniverso({
  cena, largura, altura, desenharAntesDaCena, redimensionarAntesDaCena,
}: OpcoesDoRenderizadorDoUniverso): RenderizadorDoUniverso {
  const razaoPixel = razaoDePixelDoUniverso();

  // Sem antialias: o compositor desenha num alvo próprio, então o MSAA do canvas só custaria memória.
  const renderizador = new WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderizador.setPixelRatio(razaoPixel);
  renderizador.setSize(largura, altura);
  renderizador.toneMapping = ACESFilmicToneMapping;
  renderizador.toneMappingExposure = 1.12;

  const compositor = new EffectComposer(renderizador);
  compositor.setPixelRatio(razaoPixel);
  compositor.setSize(largura, altura);
  // A câmera só existe depois do canvas; o passo recebe a câmera real a cada quadro.
  const passoDaCena = new RenderPass(cena, new PerspectiveCamera());
  compositor.addPass(passoDaCena);
  const bloom = new UnrealBloomPass(new Vector2(largura, altura), 0.28, 0.37, 0.7);
  compositor.addPass(bloom);
  const saidaDoCompositor = new OutputPass();
  compositor.addPass(saidaDoCompositor);

  /** Repassa o tamanho em pixels físicos para o passo externo ficar alinhado ao buffer do compositor. */
  function aplicarTamanho(novaLargura: number, novaAltura: number) {
    renderizador.setSize(novaLargura, novaAltura);
    compositor.setSize(novaLargura, novaAltura);
    redimensionarAntesDaCena(Math.floor(novaLargura * razaoPixel), Math.floor(novaAltura * razaoPixel));
  }
  aplicarTamanho(largura, altura);

  return {
    tela: renderizador.domElement,
    desenhar(cameraDoQuadro) {
      passoDaCena.camera = cameraDoQuadro;
      desenharAntesDaCena(renderizador, cameraDoQuadro);
      compositor.render();
    },
    redimensionar: aplicarTamanho,
    destruir() {
      bloom.dispose();
      saidaDoCompositor.dispose();
      compositor.dispose();
      renderizador.dispose();
      renderizador.domElement.remove();
    },
  };
}
