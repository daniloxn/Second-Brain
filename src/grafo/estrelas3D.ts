// Estrelas brilhantes que representam as notas do cofre no espaço 3D.
// Usa shader com núcleo incandescente, corona suave, pontas de difração e cintilação realista.

import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from "three";
import {
  calcularLimiarDeHub,
  classificarCorpoCeleste,
  corDaEstrela,
  tamanhoDaEstrela,
  type PaletaEstelar,
} from "./aparenciaDoUniverso";
import type { GrafoDoCofre } from "./contratoGrafo";

export interface Estrelas3D {
  pontosDasEstrelas: Points;
  atualizarCores: (coresPersonalizadas: Record<string, string>) => void;
  atualizarDestaques: (
    indiceAtivo: number | null,
    vizinhosAtivos: Set<number>,
    buscaAtiva: boolean,
    indicesEncontrados: Set<number>,
  ) => void;
  animar: (tempoEmSegundos: number) => void;
  destruir: () => void;
}

const SHADER_VERTICE_ESTRELAS = /* glsl */ `
  attribute float tamanho;
  attribute float fase;
  attribute float destaque;
  attribute float pesoConexoes;
  attribute vec3 corEstrela;

  uniform float tempo;
  uniform float razaoPixel;

  varying vec3 vCor;
  varying float vBrilho;
  varying float vDestaque;
  varying float vPeso;

  void main() {
    vCor = corEstrela;
    vDestaque = destaque;
    vPeso = pesoConexoes;

    float cintilacao = 0.90 + 0.10 * sin(tempo * 1.45 + fase);
    float fatorDestaque = destaque > 1.5 ? 1.85 : (destaque > 0.5 ? 1.38 : (destaque < -0.5 ? 0.35 : 1.0));
    vBrilho = cintilacao * fatorDestaque;

    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    if (tamanho <= 0.01) {
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float escalaTamanho = destaque > 1.5 ? 1.65 : (destaque > 0.5 ? 1.32 : (destaque < -0.5 ? 0.72 : 1.25));
    float tamanhoProjetado = tamanho * escalaTamanho * razaoPixel * (250.0 / max(-mv.z, 18.0));
    gl_PointSize = clamp(tamanhoProjetado, 5.0, 108.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const SHADER_FRAGMENTO_ESTRELAS = /* glsl */ `
  varying vec3 vCor;
  varying float vBrilho;
  varying float vDestaque;
  varying float vPeso;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;

    // Núcleo quente quase branco e corona exponencial suave.
    float nucleo = exp(-d * d * 42.0);
    float haloInterno = exp(-d * 8.5) * 0.75;
    float coronaExterna = exp(-d * 3.6) * 0.34;

    // Pontas de difração óptica sutis em estrelas conectadas ou em destaque.
    float forcaPontas = clamp(vPeso * 0.55 + (vDestaque > 0.5 ? 0.5 : 0.0), 0.08, 0.85);
    float cruzH = exp(-abs(uv.y) * 34.0) * exp(-abs(uv.x) * 4.5);
    float cruzV = exp(-abs(uv.x) * 34.0) * exp(-abs(uv.y) * 4.5);
    float pontas = (cruzH + cruzV) * forcaPontas * (1.0 - smoothstep(0.5, 1.0, d));

    float intensidade = (nucleo * 1.55 + haloInterno + coronaExterna + pontas * 0.65) * vBrilho;
    vec3 corNucleo = mix(vCor, vec3(1.0, 0.98, 0.95), clamp(nucleo * 0.88 + (vDestaque > 1.5 ? 0.35 : 0.0), 0.0, 1.0));
    float alfa = clamp(intensidade, 0.0, 1.0);

    gl_FragColor = vec4(corNucleo * intensidade, alfa);
  }
`;

/** Cria a camada de estrelas brilhantes correspondentes às notas do grafo. */
export function criarEstrelas3D(grafo: GrafoDoCofre, paleta: PaletaEstelar): Estrelas3D {
  const quantidade = grafo.nos.length;
  const posicoes = new Float32Array(quantidade * 3);
  const cores = new Float32Array(quantidade * 3);
  const tamanhos = new Float32Array(quantidade);
  const fases = new Float32Array(quantidade);
  const destaques = new Float32Array(quantidade);
  const pesos = new Float32Array(quantidade);

  const limiarHub = calcularLimiarDeHub(grafo.nos);

  grafo.nos.forEach((no, indice) => {
    const forma = classificarCorpoCeleste(no, limiarHub);
    posicoes.set(no.posicao, indice * 3);
    cores.set(corDaEstrela(no, paleta).toArray(), indice * 3);
    tamanhos[indice] = tamanhoDaEstrela(no, forma);
    fases[indice] = ((indice * 1.6180339) % 1) * Math.PI * 2;
    pesos[indice] = Math.min(1, no.conexoes / 8);
  });

  const geometria = new BufferGeometry();
  geometria.setAttribute("position", new BufferAttribute(posicoes, 3));
  const atributoCor = new BufferAttribute(cores, 3);
  geometria.setAttribute("corEstrela", atributoCor);
  geometria.setAttribute("tamanho", new BufferAttribute(tamanhos, 1));
  geometria.setAttribute("fase", new BufferAttribute(fases, 1));
  const atributoDestaque = new BufferAttribute(destaques, 1);
  geometria.setAttribute("destaque", atributoDestaque);
  geometria.setAttribute("pesoConexoes", new BufferAttribute(pesos, 1));

  const material = new ShaderMaterial({
    uniforms: {
      tempo: { value: 0 },
      razaoPixel: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: SHADER_VERTICE_ESTRELAS,
    fragmentShader: SHADER_FRAGMENTO_ESTRELAS,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
  });

  const pontosDasEstrelas = new Points(geometria, material);
  pontosDasEstrelas.renderOrder = 3;
  pontosDasEstrelas.frustumCulled = false;

  return {
    pontosDasEstrelas,
    atualizarCores(coresPersonalizadas) {
      grafo.nos.forEach((no, indice) => {
        const corCustom = coresPersonalizadas[no.caminho];
        const corFinal = corCustom ? new Color(corCustom) : corDaEstrela(no, paleta);
        cores.set(corFinal.toArray(), indice * 3);
      });
      atributoCor.needsUpdate = true;
    },
    atualizarDestaques(indiceAtivo, vizinhosAtivos, buscaAtiva, indicesEncontrados) {
      for (let i = 0; i < quantidade; i++) {
        if (indiceAtivo !== null) {
          if (i === indiceAtivo) destaques[i] = 2;
          else if (vizinhosAtivos.has(i)) destaques[i] = 1;
          else destaques[i] = buscaAtiva && indicesEncontrados.has(i) ? 0.4 : -1;
        } else if (buscaAtiva) {
          destaques[i] = indicesEncontrados.has(i) ? 1.5 : -1;
        } else {
          destaques[i] = 0;
        }
      }
      atributoDestaque.needsUpdate = true;
    },
    animar(tempoEmSegundos) {
      material.uniforms.tempo.value = tempoEmSegundos;
    },
    destruir() {
      geometria.dispose();
      material.dispose();
    },
  };
}
