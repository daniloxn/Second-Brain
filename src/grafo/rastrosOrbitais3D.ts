// Desenha estrelas de fundo com rastros orbitais, sem criar nós ou ligações no cofre.

import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Group, LineSegments, Points, ShaderMaterial,
} from "three";
import { razaoDePixelDoUniverso } from "./aparenciaDoUniverso";
import type { VolumeDaGalaxia } from "./contratoGrafo";

const SEGMENTOS_POR_RASTRO = 72;
// Todos os rastros orbitam no mesmo plano equatorial das estrelas.
const INCLINACOES = [0, 0, 0, 0, 0, 0, 0, 0, 0];

const MOVIMENTO_ORBITAL = /* glsl */ `
  attribute vec3 tangente;
  attribute float velocidade;
  uniform float tempoOrbita;

  vec3 posicaoOrbital() {
    float fase = tempoOrbita * velocidade;
    return position * cos(fase) + tangente * sin(fase);
  }
`;

const VERTICE_RASTRO = /* glsl */ `
  ${MOVIMENTO_ORBITAL}
  attribute float progresso;
  varying float vProgresso;
  void main() {
    vProgresso = progresso;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(posicaoOrbital(), 1.0);
  }
`;

const FRAGMENTO_RASTRO = /* glsl */ `
  varying float vProgresso;
  void main() {
    float brilho = vProgresso * vProgresso;
    gl_FragColor = vec4(vec3(0.72, 0.80, 0.92), brilho * 0.40);
  }
`;

const VERTICE_ESTRELA_ORBITAL = /* glsl */ `
  ${MOVIMENTO_ORBITAL}
  uniform float razaoPixel;
  void main() {
    vec4 posicaoVista = modelViewMatrix * vec4(posicaoOrbital(), 1.0);
    gl_PointSize = razaoPixel * clamp(1700.0 / max(-posicaoVista.z, 1.0), 6.0, 17.0);
    gl_Position = projectionMatrix * posicaoVista;
  }
`;

const FRAGMENTO_ESTRELA_ORBITAL = /* glsl */ `
  void main() {
    float distancia = length(gl_PointCoord - 0.5) * 2.0;
    float nucleo = exp(-distancia * distancia * 48.0);
    float halo = exp(-distancia * 6.0) * (1.0 - smoothstep(0.6, 1.0, distancia));
    gl_FragColor = vec4(vec3(0.85, 0.92, 1.0) * (nucleo * 2.8 + halo * 0.48), 1.0);
  }
`;

/** Espalha arcos inclinados em torno do núcleo com o ponto mais brilhante na ponta. */
export function criarRastrosOrbitais3D(volume: VolumeDaGalaxia) {
  const posicoesDosRastros: number[] = [];
  const tangentesDosRastros: number[] = [];
  const velocidadesDosRastros: number[] = [];
  const progressosDosRastros: number[] = [];
  const posicoesDasPontas: number[] = [];
  const tangentesDasPontas: number[] = [];
  const velocidadesDasPontas: number[] = [];

  INCLINACOES.forEach((inclinacao, indice) => {
    const raio = volume.raio * (0.47 + ((indice * 7) % 13) * 0.039);
    const fim = indice * 2.399963 + 0.5;
    const extensao = 0.62 + (indice % 4) * 0.24;
    const rumo = indice * 0.83;
    const velocidade = 0.17 * Math.pow(volume.raio * 0.65 / raio, 1.5);

    /** Projeta uma posição do arco sobre o plano orbital inclinado desta estrela. */
    function posicaoNoArco(angulo: number) {
      const x = raio * Math.cos(angulo);
      const z = raio * Math.sin(angulo);
      const zInclinado = z * Math.cos(inclinacao);
      return [
        x * Math.cos(rumo) - zInclinado * Math.sin(rumo),
        z * Math.sin(inclinacao),
        x * Math.sin(rumo) + zInclinado * Math.cos(rumo),
      ];
    }

    let anguloAnterior = fim - extensao;
    for (let segmento = 1; segmento <= SEGMENTOS_POR_RASTRO; segmento++) {
      const progresso = segmento / SEGMENTOS_POR_RASTRO;
      const anguloAtual = fim - (1 - progresso) * extensao;
      posicoesDosRastros.push(...posicaoNoArco(anguloAnterior), ...posicaoNoArco(anguloAtual));
      // O vetor a 90° permite mover o arco inteiro no plano inclinado diretamente no shader.
      tangentesDosRastros.push(...posicaoNoArco(anguloAnterior + Math.PI / 2), ...posicaoNoArco(anguloAtual + Math.PI / 2));
      velocidadesDosRastros.push(velocidade, velocidade);
      progressosDosRastros.push((segmento - 1) / SEGMENTOS_POR_RASTRO, progresso);
      anguloAnterior = anguloAtual;
    }
    posicoesDasPontas.push(...posicaoNoArco(fim));
    tangentesDasPontas.push(...posicaoNoArco(fim + Math.PI / 2));
    velocidadesDasPontas.push(velocidade);
  });

  const geometriaRastros = new BufferGeometry();
  geometriaRastros.setAttribute("position", new BufferAttribute(new Float32Array(posicoesDosRastros), 3));
  geometriaRastros.setAttribute("tangente", new BufferAttribute(new Float32Array(tangentesDosRastros), 3));
  geometriaRastros.setAttribute("velocidade", new BufferAttribute(new Float32Array(velocidadesDosRastros), 1));
  geometriaRastros.setAttribute("progresso", new BufferAttribute(new Float32Array(progressosDosRastros), 1));
  const geometriaPontas = new BufferGeometry();
  geometriaPontas.setAttribute("position", new BufferAttribute(new Float32Array(posicoesDasPontas), 3));
  geometriaPontas.setAttribute("tangente", new BufferAttribute(new Float32Array(tangentesDasPontas), 3));
  geometriaPontas.setAttribute("velocidade", new BufferAttribute(new Float32Array(velocidadesDasPontas), 1));

  const tempoOrbita = { value: 0 };
  const materialRastros = new ShaderMaterial({
    uniforms: { tempoOrbita },
    vertexShader: VERTICE_RASTRO,
    fragmentShader: FRAGMENTO_RASTRO,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const materialPontas = new ShaderMaterial({
    uniforms: { tempoOrbita, razaoPixel: { value: razaoDePixelDoUniverso() } },
    vertexShader: VERTICE_ESTRELA_ORBITAL,
    fragmentShader: FRAGMENTO_ESTRELA_ORBITAL,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });

  const linhasOrbitais = new LineSegments(geometriaRastros, materialRastros);
  const estrelasOrbitais = new Points(geometriaPontas, materialPontas);
  linhasOrbitais.renderOrder = 2;
  estrelasOrbitais.renderOrder = 3;
  linhasOrbitais.frustumCulled = false;
  estrelasOrbitais.frustumCulled = false;
  const grupo = new Group();
  grupo.add(linhasOrbitais, estrelasOrbitais);

  return {
    grupo,
    /** Atualiza a fase compartilhada pelos rastros e por suas estrelas. */
    animar(tempoEmSegundos: number) {
      tempoOrbita.value = tempoEmSegundos;
    },
    /** Libera os buffers e materiais do efeito orbital. */
    destruir() {
      geometriaRastros.dispose();
      geometriaPontas.dispose();
      materialRastros.dispose();
      materialPontas.dispose();
    },
  };
}
