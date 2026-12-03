// Desenha o campo gravitacional do buraco negro em resolução reduzida e o reaplica na cena em tela cheia.
// O ray marching do shader é o trecho mais caro do universo; aqui ele roda em 1/4 dos pixels.
// Não define a aparência do buraco negro: só recebe a malha pronta e cuida de onde e em que tamanho desenhá-la.

import {
  Color,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type WebGLRenderer,
} from "three";

export interface CampoGravitacionalReduzido {
  /** Quadro de tela cheia que entra na cena principal no lugar da malha original. */
  quadroNaCena: Mesh;
  renderizarCampo: (renderizador: WebGLRenderer, camera: Camera) => void;
  redimensionar: (larguraEmPixels: number, alturaEmPixels: number) => void;
  destruir: () => void;
}

/** Fração de cada eixo usada no alvo reduzido: 0.5 desenha um quarto dos pixels. */
const ESCALA_DO_CAMPO = 0.5;

const VERTICE_DO_QUADRO = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Lê pelo pixel da tela porque o quadro cobre a viewport inteira na mesma ordem de desenho da malha original.
const FRAGMENTO_DO_QUADRO = /* glsl */ `
  uniform sampler2D campoReduzido;
  uniform vec2 tamanhoDaTela;

  void main() {
    gl_FragColor = texture2D(campoReduzido, gl_FragCoord.xy / tamanhoDaTela);
  }
`;

/** Move a malha do campo para uma cena própria e cria o quadro que a substitui na cena principal. */
export function criarCampoGravitacionalReduzido(malhaDoCampo: Mesh): CampoGravitacionalReduzido {
  const cenaDoCampo = new Scene();
  cenaDoCampo.add(malhaDoCampo);

  // Meia precisão preserva o brilho acima de 1.0 que o bloom e o tone mapping usam depois.
  const alvoReduzido = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });

  const geometriaDoQuadro = new PlaneGeometry(2, 2);
  const materialDoQuadro = new ShaderMaterial({
    uniforms: {
      campoReduzido: { value: alvoReduzido.texture },
      tamanhoDaTela: { value: new Vector2(1, 1) },
    },
    vertexShader: VERTICE_DO_QUADRO,
    fragmentShader: FRAGMENTO_DO_QUADRO,
    // Mesma mistura pré-multiplicada da malha original, para o resultado final ser equivalente.
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: NormalBlending,
    premultipliedAlpha: true,
  });
  const quadroNaCena = new Mesh(geometriaDoQuadro, materialDoQuadro);
  quadroNaCena.renderOrder = malhaDoCampo.renderOrder;
  quadroNaCena.frustumCulled = false;

  const corDeLimpezaAnterior = new Color();

  return {
    quadroNaCena,
    renderizarCampo(renderizador, camera) {
      const alvoAnterior = renderizador.getRenderTarget();
      renderizador.getClearColor(corDeLimpezaAnterior);
      const alfaDeLimpezaAnterior = renderizador.getClearAlpha();
      // Fundo transparente: só o campo entra no alvo, e o quadro o mistura sobre o que já foi desenhado.
      renderizador.setClearColor(0x000000, 0);
      renderizador.setRenderTarget(alvoReduzido);
      renderizador.render(cenaDoCampo, camera);
      renderizador.setRenderTarget(alvoAnterior);
      renderizador.setClearColor(corDeLimpezaAnterior, alfaDeLimpezaAnterior);
    },
    redimensionar(larguraEmPixels, alturaEmPixels) {
      alvoReduzido.setSize(
        Math.max(Math.round(larguraEmPixels * ESCALA_DO_CAMPO), 1),
        Math.max(Math.round(alturaEmPixels * ESCALA_DO_CAMPO), 1),
      );
      materialDoQuadro.uniforms.tamanhoDaTela.value.set(larguraEmPixels, alturaEmPixels);
    },
    destruir() {
      alvoReduzido.dispose();
      geometriaDoQuadro.dispose();
      materialDoQuadro.dispose();
    },
  };
}
