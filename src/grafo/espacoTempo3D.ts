// Malha 3D de curvatura do espaço-tempo (poço gravitacional) ao redor do buraco negro.
// Desenha apenas o campo espacial contínuo; não representa notas nem conexões.

import { AdditiveBlending, DoubleSide, Mesh, RingGeometry, ShaderMaterial } from "three";
import type { VolumeDaGalaxia } from "./contratoGrafo";

export interface EspacoTempo3D {
  objetos: Mesh[];
  animar: (tempoEmSegundos: number) => void;
  destruir: () => void;
}

const SHADER_VERTICE_ESPACO_TEMPO = /* glsl */ `
  uniform float raioInterno;
  uniform float raioExterno;
  varying vec3 vPosicaoLocal;
  varying float vRaio;

  void main() {
    vec3 pos = position;
    // RingGeometry nasce no plano XY; giramos para o plano XZ e afundamos o funil gravitacional em -Y.
    float r = length(pos.xy);
    float poco = -26.0 / pow(max(r * 0.22, 1.6), 1.05) + 2.8;
    float atenua = 1.0 - smoothstep(raioInterno + 14.0, raioExterno, r);
    vec3 mundoLocal = vec3(pos.x, poco * atenua - 3.0, pos.y);
    vPosicaoLocal = mundoLocal;
    vRaio = r;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(mundoLocal, 1.0);
  }
`;

const SHADER_FRAGMENTO_ESPACO_TEMPO = /* glsl */ `
  uniform float tempo;
  uniform float raioInterno;
  uniform float raioExterno;
  varying vec3 vPosicaoLocal;
  varying float vRaio;

  float linhaDeGrade(float coord, float largura) {
    float derivada = fwidth(coord);
    float dist = abs(fract(coord - 0.5) - 0.5) / max(derivada, 0.0001);
    return 1.0 - smoothstep(0.0, largura, dist);
  }

  void main() {
    float r = max(vRaio, 0.001);
    float angulo = atan(vPosicaoLocal.z, vPosicaoLocal.x);

    // Anéis equipotenciais que se comprimem perto do horizonte e meridianos geodésicos radiais.
    float coordAnel = sqrt(r) * 1.45;
    float aneis = linhaDeGrade(coordAnel, 0.9);
    float meridianos = linhaDeGrade((angulo / 6.2831853) * 32.0, 0.9) * smoothstep(10.0, 32.0, r) * 0.62;
    float onda = 0.85 + 0.15 * sin(r * 0.22 - tempo * 0.6);

    float mascaraInterna = smoothstep(raioInterno + 2.5, raioInterno + 13.0, r);
    float mascaraExterna = 1.0 - smoothstep(raioExterno * 0.22, raioExterno * 0.57, r);
    float intensidade = max(aneis, meridianos) * mascaraInterna * mascaraExterna * onda;

    if (intensidade < 0.004) discard;

    vec3 corMalha = mix(vec3(0.76, 0.58, 0.40), vec3(0.32, 0.42, 0.56), smoothstep(16.0, 58.0, r));
    gl_FragColor = vec4(corMalha, intensidade * 0.012);
  }
`;

/** Cria a malha curva do espaço-tempo afundando em direção ao buraco negro. */
export function criarEspacoTempo3D(volume: VolumeDaGalaxia): EspacoTempo3D {
  const raioInterno = volume.raioDoNucleo * 0.52;
  const raioExterno = volume.raio * 1.24;
  const geometria = new RingGeometry(raioInterno, raioExterno, 160, 64);

  const material = new ShaderMaterial({
    uniforms: {
      tempo: { value: 0 },
      raioInterno: { value: raioInterno },
      raioExterno: { value: raioExterno },
    },
    vertexShader: SHADER_VERTICE_ESPACO_TEMPO,
    fragmentShader: SHADER_FRAGMENTO_ESPACO_TEMPO,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
    blending: AdditiveBlending,
  });

  const malha = new Mesh(geometria, material);
  malha.renderOrder = 2;
  malha.frustumCulled = false;

  return {
    objetos: [malha],
    animar(tempoEmSegundos) {
      material.uniforms.tempo.value = tempoEmSegundos;
    },
    destruir() {
      geometria.dispose();
      material.dispose();
    },
  };
}
