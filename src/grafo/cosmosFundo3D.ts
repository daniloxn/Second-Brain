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
import type { VolumeDaGalaxia } from "./contratoGrafo";

export interface CosmosFundo3D {
  objetos: Object3D[];
  animar: (tempoEmSegundos: number) => void;
  destruir: () => void;
}

const QUANTIDADE_ESTRELAS_DISTANTES = 3600;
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
    gl_PointSize = clamp(tamanho * razaoPixel * (520.0 / max(-mv.z, 80.0)), 1.6, 8.5);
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

function criarGeradorComSemente(semente: number): () => number {
  let estado = semente;
  return () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function criarTexturaNebulosa(corCss: string): CanvasTexture {
  const tamanho = 256;
  const tela = document.createElement("canvas");
  tela.width = tamanho;
  tela.height = tamanho;
  const contexto = tela.getContext("2d")!;
  const metade = tamanho / 2;
  const gradiente = contexto.createRadialGradient(metade, metade, 0, metade, metade, metade);
  gradiente.addColorStop(0, corCss);
  gradiente.addColorStop(0.35, corCss.replace(/[\d.]+\)$/, "0.35)"));
  gradiente.addColorStop(1, "rgba(0, 0, 0, 0)");
  contexto.fillStyle = gradiente;
  contexto.fillRect(0, 0, tamanho, tamanho);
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
    const intensidade = 0.45 + Math.pow(sortear(), 1.4) * 0.75;
    cores.set(cor.multiplyScalar(intensidade).toArray(), i * 3);
    tamanhos[i] = 2.1 + Math.pow(sortear(), 2.8) * 4.8;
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
      razaoPixel: { value: Math.min(window.devicePixelRatio || 1, 2) },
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

  const configuracaoNebulosas = [
    { cor: "rgba(92, 114, 168, 1)", escala: volume.raio * 2.2, opacidade: 0.065 },
    { cor: "rgba(214, 165, 108, 1)", escala: volume.raio * 1.4, opacidade: 0.045 },
    { cor: "rgba(76, 98, 138, 1)", escala: volume.raio * 2.5, opacidade: 0.055 },
    { cor: "rgba(148, 182, 224, 1)", escala: volume.raio * 1.8, opacidade: 0.04 },
    { cor: "rgba(112, 98, 152, 1)", escala: volume.raio * 2.0, opacidade: 0.04 },
  ];

  const texturasNebulosas = configuracaoNebulosas.map((cfg) => criarTexturaNebulosa(cfg.cor));
  const nebulosas = configuracaoNebulosas.map((cfg, indice) => {
    const material = new SpriteMaterial({
      map: texturasNebulosas[indice],
      transparent: true,
      opacity: cfg.opacidade,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const sprite = new Sprite(material);
    sprite.scale.setScalar(cfg.escala);
    const raio = volume.raio * (0.35 + sortear() * 0.9);
    const angulo = sortear() * Math.PI * 2;
    sprite.position.set(Math.cos(angulo) * raio, (sortear() - 0.5) * volume.semiEspessura * 2.2, Math.sin(angulo) * raio);
    sprite.renderOrder = 0;
    return { sprite, material };
  });

  return {
    objetos: [campoEstelar, ...nebulosas.map((n) => n.sprite)],
    animar(tempoEmSegundos) {
      materialEstrelas.uniforms.tempo.value = tempoEmSegundos;
      campoEstelar.rotation.y = tempoEmSegundos * 0.0025;
    },
    destruir() {
      geometria.dispose();
      materialEstrelas.dispose();
      texturasNebulosas.forEach((t) => t.dispose());
      nebulosas.forEach((n) => n.material.dispose());
    },
  };
}
