// Desenha a poeira que circunda o disco de acreção, fora da malha do horizonte de eventos.

import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from "three";
import { razaoDePixelDoUniverso } from "./aparenciaDoUniverso";

const QUANTIDADE_DE_GRAOS = 2100;
const VERTICE_POEIRA = /* glsl */ `
  attribute vec3 orbitaDoGrao;
  attribute float brilhoDoGrao;
  uniform float tempo;
  uniform float razaoPixel;
  varying float vBrilho;

  void main() {
    float raio = orbitaDoGrao.x;
    float angulo = orbitaDoGrao.y + tempo * 0.65 * pow(12.0 / raio, 1.5);
    float x = raio * cos(angulo);
    float z = raio * sin(angulo);
    vec3 posicao = vec3(x, orbitaDoGrao.z, z);
    vec4 naVista = modelViewMatrix * vec4(posicao, 1.0);
    gl_Position = projectionMatrix * naVista;
    gl_PointSize = razaoPixel * clamp((1.6 + brilhoDoGrao * 2.6) * 177.0 / max(-naVista.z, 16.0), 1.4, 8.5);
    vBrilho = brilhoDoGrao * (1.0 - smoothstep(12.0, 34.0, raio));
  }
`;

const FRAGMENTO_POEIRA = /* glsl */ `
  varying float vBrilho;

  void main() {
    vec2 ponto = (gl_PointCoord - 0.5) * 2.0;
    float perfil = exp(-dot(ponto, ponto) * 6.8);
    vec3 cor = mix(vec3(0.62, 0.70, 0.88), vec3(1.0, 0.79, 0.52), vBrilho);
    gl_FragColor = vec4(cor, perfil * vBrilho * 0.72);
  }
`;

/** Distribui grãos ao redor da sombra, com uma nuvem mais rarefeita na borda do disco. */
export function criarPoeiraDeAcrecao3D() {
  const orbitasDosGraos = new Float32Array(QUANTIDADE_DE_GRAOS * 3);
  const brilhosDosGraos = new Float32Array(QUANTIDADE_DE_GRAOS);
  for (let indice = 0; indice < QUANTIDADE_DE_GRAOS; indice++) {
    const raio = 9.8 + 24 * Math.pow((indice * 0.754877666) % 1, 0.75);
    const angulo = indice * 2.399963;
    const altura = ((indice * 0.569840291) % 1 - 0.5) * 0.9;
    orbitasDosGraos.set([raio, angulo, altura], indice * 3);
    brilhosDosGraos[indice] = 0.10 + 0.90 * Math.pow((indice * 0.438447187) % 1, 4);
  }

  const geometriaDaPoeira = new BufferGeometry();
  geometriaDaPoeira.setAttribute("position", new BufferAttribute(new Float32Array(QUANTIDADE_DE_GRAOS * 3), 3));
  geometriaDaPoeira.setAttribute("orbitaDoGrao", new BufferAttribute(orbitasDosGraos, 3));
  geometriaDaPoeira.setAttribute("brilhoDoGrao", new BufferAttribute(brilhosDosGraos, 1));
  const materialDaPoeira = new ShaderMaterial({
    uniforms: {
      tempo: { value: 0 },
      razaoPixel: { value: razaoDePixelDoUniverso() },
    },
    vertexShader: VERTICE_POEIRA,
    fragmentShader: FRAGMENTO_POEIRA,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const pontosDaPoeira = new Points(geometriaDaPoeira, materialDaPoeira);
  pontosDaPoeira.frustumCulled = false;
  pontosDaPoeira.renderOrder = 2;

  return {
    pontosDaPoeira,
    /** Avança a poeira pelo mesmo relógio que move o disco. */
    animar(tempoEmSegundos: number) {
      materialDaPoeira.uniforms.tempo.value = tempoEmSegundos;
    },
    /** Libera os recursos da camada de partículas. */
    destruir() {
      geometriaDaPoeira.dispose();
      materialDaPoeira.dispose();
    },
  };
}
