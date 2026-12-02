// Filamentos luminosos conectando as estrelas ligadas por wikilinks no espaço 3D.
// Destaca com pulso de luz as conexões da estrela selecionada ou sob o ponteiro.

import { AdditiveBlending, BufferAttribute, BufferGeometry, LineSegments, ShaderMaterial } from "three";
import type { GrafoDoCofre } from "./contratoGrafo";

export interface Ligacoes3D {
  linhasDasLigacoes: LineSegments;
  atualizarDestaques: (indiceAtivo: number | null, buscaAtiva: boolean, indicesEncontrados: Set<number>) => void;
  animar: (tempoEmSegundos: number) => void;
  destruir: () => void;
}

const SHADER_VERTICE_LIGACOES = /* glsl */ `
  attribute float progresso;
  attribute float destaque;

  varying float vProgresso;
  varying float vDestaque;

  void main() {
    vProgresso = progresso;
    vDestaque = destaque;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHADER_FRAGMENTO_LIGACOES = /* glsl */ `
  uniform float tempo;

  varying float vProgresso;
  varying float vDestaque;

  void main() {
    // Atenua ligeiramente o meio da linha e deixa as pontas próximas às estrelas mais brilhantes.
    float perfil = 0.72 + 0.28 * cos((vProgresso - 0.5) * 3.14159);

    if (vDestaque > 0.5) {
      float pulso = 0.55 + 0.45 * sin(vProgresso * 12.566 - tempo * 3.6);
      vec3 corAtiva = mix(vec3(0.68, 0.82, 0.98), vec3(1.0, 0.94, 0.85), pulso);
      float alfa = (0.45 + 0.48 * pulso) * perfil;
      gl_FragColor = vec4(corAtiva * (0.95 + 0.55 * pulso), alfa);
      return;
    }

    if (vDestaque < -0.5) {
      gl_FragColor = vec4(0.35, 0.44, 0.58, 0.045);
      return;
    }

    vec3 corPadrao = vec3(0.54, 0.69, 0.88);
    gl_FragColor = vec4(corPadrao * 0.75, 0.084 * perfil);
  }
`;

/** Constrói os segmentos luminosos entre notas ligadas por wikilink. */
export function criarLigacoes3D(grafo: GrafoDoCofre): Ligacoes3D {
  const total = grafo.ligacoes.length;
  const posicoes = new Float32Array(total * 6);
  const progressos = new Float32Array(total * 2);
  const destaques = new Float32Array(total * 2);

  grafo.ligacoes.forEach((ligacao, indice) => {
    const origem = grafo.nos[ligacao.origem].posicao;
    const destino = grafo.nos[ligacao.destino].posicao;
    posicoes.set(origem, indice * 6);
    posicoes.set(destino, indice * 6 + 3);
    progressos[indice * 2] = 0;
    progressos[indice * 2 + 1] = 1;
  });

  const geometria = new BufferGeometry();
  geometria.setAttribute("position", new BufferAttribute(posicoes, 3));
  geometria.setAttribute("progresso", new BufferAttribute(progressos, 1));
  const atributoDestaque = new BufferAttribute(destaques, 1);
  geometria.setAttribute("destaque", atributoDestaque);

  const material = new ShaderMaterial({
    uniforms: { tempo: { value: 0 } },
    vertexShader: SHADER_VERTICE_LIGACOES,
    fragmentShader: SHADER_FRAGMENTO_LIGACOES,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
  });

  const linhasDasLigacoes = new LineSegments(geometria, material);
  linhasDasLigacoes.renderOrder = 2;
  linhasDasLigacoes.frustumCulled = false;

  return {
    linhasDasLigacoes,
    atualizarDestaques(indiceAtivo, buscaAtiva, indicesEncontrados) {
      grafo.ligacoes.forEach((ligacao, indice) => {
        let valor = 0;
        if (indiceAtivo !== null) {
          valor = ligacao.origem === indiceAtivo || ligacao.destino === indiceAtivo ? 1 : -1;
        } else if (buscaAtiva) {
          valor = indicesEncontrados.has(ligacao.origem) && indicesEncontrados.has(ligacao.destino) ? 1 : -1;
        }
        destaques[indice * 2] = valor;
        destaques[indice * 2 + 1] = valor;
      });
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
