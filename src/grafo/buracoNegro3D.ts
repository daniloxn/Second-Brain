// Buraco negro central em 3D com esfera oclusora do horizonte de eventos e campo de lente gravitacional.
// Respeita o raio do núcleo enviado pelo backend e fornece destaque visual quando focado como Home.

import {
  BackSide,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  ShaderMaterial,
  SphereGeometry,
  type Camera,
  type Object3D,
  type WebGLRenderer,
} from "three";
import { SHADER_FRAGMENTO_BURACO_NEGRO, SHADER_VERTICE_BURACO_NEGRO } from "./buracoNegroShader";
import { criarCampoGravitacionalReduzido } from "./campoGravitacionalReduzido";
import type { VolumeDaGalaxia } from "./contratoGrafo";
import { criarPoeiraDeAcrecao3D } from "./poeiraDeAcrecao3D";

export interface BuracoNegro3D {
  objetos: Object3D[];
  definirDestaque: (ativo: boolean) => void;
  animar: (tempoEmSegundos: number) => void;
  /** Precisa rodar antes do render principal de cada quadro, com a mesma câmera. */
  renderizarCampo: (renderizador: WebGLRenderer, camera: Camera) => void;
  /** Recebe o tamanho do buffer de desenho em pixels físicos. */
  redimensionar: (larguraEmPixels: number, alturaEmPixels: number) => void;
  destruir: () => void;
}

const RAIO_SCHWARZSCHILD = 2.42;
const RAIO_CAMPO_GRAVITACIONAL = 21.2;
/** Sombra aparente (~2.598 * Rs): oculta estrelas atrás do horizonte sem vazar bordas. */
export const RAIO_ESFERA_OCLUSORA = 6.05;
/** Cobre a sombra e o anel brilhante de fótons para tornar o clique em Home natural. */
export const RAIO_CLIQUE_BURACO_NEGRO = 11.5;

/** Constrói o buraco negro relativístico no centro da galáxia. */
export function criarBuracoNegro3D(volume: VolumeDaGalaxia): BuracoNegro3D {
  const raioCampo = Math.max(volume.raioDoNucleo + 1.2, RAIO_CAMPO_GRAVITACIONAL);

  // Escreve no buffer de profundidade antes das estrelas para ocultar o que passa atrás da sombra.
  const geometriaOclusora = new SphereGeometry(RAIO_ESFERA_OCLUSORA, 48, 36);
  const materialOclusor = new MeshBasicMaterial({ color: 0x000000, depthWrite: true, depthTest: true });
  const esferaOclusora = new Mesh(geometriaOclusora, materialOclusor);
  esferaOclusora.renderOrder = 0;

  const geometriaCampo = new SphereGeometry(raioCampo, 72, 54);
  const materialCampo = new ShaderMaterial({
    uniforms: {
      tempo: { value: 0 },
      destaque: { value: 0 },
      raioCampo: { value: raioCampo },
      raioSombra: { value: RAIO_ESFERA_OCLUSORA },
      raioSchwarzschild: { value: RAIO_SCHWARZSCHILD },
      raioInternoDisco: { value: RAIO_ESFERA_OCLUSORA * 0.94 },
      raioExternoDisco: { value: raioCampo * 0.95 },
    },
    vertexShader: SHADER_VERTICE_BURACO_NEGRO,
    fragmentShader: SHADER_FRAGMENTO_BURACO_NEGRO,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: BackSide,
    blending: NormalBlending,
    premultipliedAlpha: true,
  });
  const campoGravitacional = new Mesh(geometriaCampo, materialCampo);
  campoGravitacional.renderOrder = 1;
  campoGravitacional.frustumCulled = false;
  // O campo sai da cena principal: ele é desenhado em resolução reduzida e entra pelo quadro de tela cheia.
  const campoReduzido = criarCampoGravitacionalReduzido(campoGravitacional);
  const poeira = criarPoeiraDeAcrecao3D();

  return {
    objetos: [esferaOclusora, campoReduzido.quadroNaCena, poeira.pontosDaPoeira],
    definirDestaque(ativo) {
      materialCampo.uniforms.destaque.value = ativo ? 1 : 0;
    },
    animar(tempoEmSegundos) {
      materialCampo.uniforms.tempo.value = tempoEmSegundos;
      poeira.animar(tempoEmSegundos);
    },
    renderizarCampo: campoReduzido.renderizarCampo,
    redimensionar: campoReduzido.redimensionar,
    destruir() {
      geometriaOclusora.dispose();
      materialOclusor.dispose();
      geometriaCampo.dispose();
      materialCampo.dispose();
      campoReduzido.destruir();
      poeira.destruir();
    },
  };
}
