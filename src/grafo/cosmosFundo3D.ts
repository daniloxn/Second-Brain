// Fundo cósmico profundo: milhares de estrelas distantes com temperaturas espectrais e poeira galáctica sutil.
// Posições determinísticas; serve apenas para profundidade 3D ao girar a câmera em todas as dimensões.

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Points,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  type Object3D,
} from "three";
import { razaoDePixelDoUniverso } from "./aparenciaDoUniverso";
import type { VolumeDaGalaxia } from "./contratoGrafo";

export interface CosmosFundo3D {
  objetos: Object3D[];
  animar: (tempoEmSegundos: number) => void;
  destruir: () => void;
}

const QUANTIDADE_ESTRELAS_DISTANTES = 7600;
const CORES_ESPECTRAIS = ["#cfe2ff", "#eef3ff", "#fff1dc", "#a9c7e8", "#f7dec0", "#dce8ff"];

const SHADER_VERTICE_ESTRELAS_FUNDO = /* glsl */ `
  attribute float tamanho;
  attribute float fase;
  attribute vec3 corEstrela;
  uniform float tempo;
  uniform float razaoPixel;
  varying vec3 vCor;
  varying float vBrilho;

  void main() {
    vCor = corEstrela;
    vBrilho = 0.80 + 0.20 * sin(tempo * 0.85 + fase);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = razaoPixel * clamp(tamanho * (510.0 / max(-mv.z, 80.0)), 1.7, 6.5);
    gl_Position = projectionMatrix * mv;
  }
`;

const SHADER_FRAGMENTO_ESTRELAS_FUNDO = /* glsl */ `
  varying vec3 vCor;
  varying float vBrilho;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float nucleo = exp(-d * d * 20.0);
    float halo = exp(-d * 4.2) * 0.45;
    float alfa = (nucleo + halo) * vBrilho;
    gl_FragColor = vec4(vCor * alfa * 1.35, alfa);
  }
`;

/** Recria o mesmo campo ao atualizar o grafo depois de uma alteração no cofre. */
function criarGeradorComSemente(semente: number): () => number {
  let estado = semente;
  return () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Gera filamentos suaves em várias escalas, com as bordas das nuvens dissolvidas no fundo. */
function criarTexturaNebulosa(sortear: () => number): CanvasTexture {
  const tamanho = 256;
  const tela = document.createElement("canvas");
  tela.width = tamanho;
  tela.height = tamanho;
  const contexto = tela.getContext("2d")!;
  const pixels = contexto.createImageData(tamanho, tamanho);
  const escalas = [4, 9, 20, 43, 88];
  const nuvens = new Float32Array(tamanho * tamanho);

  escalas.forEach((divisoes, oitava) => {
    const passo = divisoes + 1;
    const grade = Float32Array.from({ length: passo * passo }, sortear);
    const peso = Math.pow(0.61, oitava);
    for (let y = 0; y < tamanho; y++) {
      const linha = y * divisoes / tamanho;
      const yGrade = Math.floor(linha);
      const dy = linha - yGrade;
      const v = dy * dy * (3 - 2 * dy);
      for (let x = 0; x < tamanho; x++) {
        const coluna = x * divisoes / tamanho;
        const xGrade = Math.floor(coluna);
        const dx = coluna - xGrade;
        const u = dx * dx * (3 - 2 * dx);
        const canto = yGrade * passo + xGrade;
        const superior = grade[canto] * (1 - u) + grade[canto + 1] * u;
        const inferior = grade[canto + passo] * (1 - u) + grade[canto + passo + 1] * u;
        nuvens[y * tamanho + x] += (superior * (1 - v) + inferior * v) * peso;
      }
    }
  });

  nuvens.forEach((densidade, indice) => {
    const x = (indice % tamanho) * 2 / tamanho - 1;
    const y = Math.floor(indice / tamanho) * 2 / tamanho - 1;
    const borda = Math.max(0, 1 - x * x - y * y);
    const filamento = Math.min(1, Math.max(0, (densidade - 0.92) * 2.8));
    pixels.data.set([255, 255, 255, filamento * filamento * borda * borda * 255], indice * 4);
  });
  contexto.putImageData(pixels, 0, 0);
  return new CanvasTexture(tela);
}

/** Cria o campo estelar distante e manchas suaves de nebulosa ao redor da galáxia. */
export function criarCosmosFundo3D(volume: VolumeDaGalaxia): CosmosFundo3D {
  const sortear = criarGeradorComSemente(20261127);
  const posicoes = new Float32Array(QUANTIDADE_ESTRELAS_DISTANTES * 3);
  const cores = new Float32Array(QUANTIDADE_ESTRELAS_DISTANTES * 3);
  const tamanhos = new Float32Array(QUANTIDADE_ESTRELAS_DISTANTES);
  const fases = new Float32Array(QUANTIDADE_ESTRELAS_DISTANTES);

  const raioMin = volume.raio * 3.0;
  const raioMax = volume.raio * 7.2;

  for (let i = 0; i < QUANTIDADE_ESTRELAS_DISTANTES; i++) {
    const z = sortear() * 2 - 1;
    const angulo = sortear() * Math.PI * 2;
    const plano = Math.sqrt(1 - z * z);
    const distancia = raioMin + sortear() * (raioMax - raioMin);
    posicoes.set([plano * Math.cos(angulo) * distancia, z * distancia, plano * Math.sin(angulo) * distancia], i * 3);

    const cor = new Color(CORES_ESPECTRAIS[Math.floor(sortear() * CORES_ESPECTRAIS.length)]);
    const intensidade = 0.31 + Math.pow(sortear(), 2.6) * 0.86;
    cores.set(cor.multiplyScalar(intensidade).toArray(), i * 3);
    tamanhos[i] = 1.65 + Math.pow(sortear(), 3.6) * 4.9;
    fases[i] = sortear() * Math.PI * 2;
  }

  const geometria = new BufferGeometry();
  geometria.setAttribute("position", new BufferAttribute(posicoes, 3));
  geometria.setAttribute("corEstrela", new BufferAttribute(cores, 3));
  geometria.setAttribute("tamanho", new BufferAttribute(tamanhos, 1));
  geometria.setAttribute("fase", new BufferAttribute(fases, 1));

  const materialEstrelas = new ShaderMaterial({
    uniforms: {
      tempo: { value: 0 },
      razaoPixel: { value: razaoDePixelDoUniverso() },
    },
    vertexShader: SHADER_VERTICE_ESTRELAS_FUNDO,
    fragmentShader: SHADER_FRAGMENTO_ESTRELAS_FUNDO,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });

  const campoEstelar = new Points(geometria, materialEstrelas);
  campoEstelar.renderOrder = 0;
  campoEstelar.frustumCulled = false;

  const texturaNebulosa = criarTexturaNebulosa(criarGeradorComSemente(92017));
  const nebulosas = Array.from({ length: 7 }, (_, indice) => {
    const material = new SpriteMaterial({
      map: texturaNebulosa,
      color: new Color("#697bab").lerp(new Color("#a7a7af"), 0.65),
      transparent: true,
      opacity: 0.016,
      depthWrite: false,
      blending: AdditiveBlending,
      rotation: indice * 2.399963,
    });
    const sprite = new Sprite(material);
    const escala = volume.raio * 3.4;
    sprite.scale.set(escala, escala * 0.74, 1);
    const angulo = indice * 2.399963;
    sprite.position.set(Math.cos(angulo) * volume.raio, Math.sin(angulo) * volume.raio, -volume.raio * (0.9 + indice * 0.12));
    sprite.renderOrder = 0;
    return { sprite, material };
  });

  return {
    objetos: [campoEstelar, ...nebulosas.map((n) => n.sprite)],
    animar(tempoEmSegundos) {
      materialEstrelas.uniforms.tempo.value = tempoEmSegundos;
    },
    destruir() {
      geometria.dispose();
      materialEstrelas.dispose();
      texturaNebulosa.dispose();
      nebulosas.forEach((n) => n.material.dispose());
    },
  };
}
