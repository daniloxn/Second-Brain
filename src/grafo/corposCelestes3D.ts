// Corpos celestes 3D para notas muito conectadas: mini planetas com atmosfera/anéis e supernovas.
// Crescem conforme a quantidade de ligações da nota e respondem ao raycaster como estrelas.

import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  Group,
  Mesh,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
} from "three";
import { calcularLimiarDeHub, classificarCorpoCeleste, sementeDoCaminho } from "./aparenciaDoUniverso";
import type { GrafoDoCofre } from "./contratoGrafo";

export interface CorposCelestes3D {
  grupo: Group;
  objetosRaycast: Mesh[];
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

interface ItemCeleste {
  indice: number;
  caminho: string;
  forma: "planeta" | "supernova";
  corPadraoBase: Color;
  corPadraoDetalhe: Color;
  corPadraoAtmosfera: Color;
  malhaPrincipal: Mesh;
  materiais: ShaderMaterial[];
  velocidadeRotacao: number;
}

const PALETAS_DE_PLANETAS = [
  { base: "#274978", detalhe: "#74b3ee", atmosfera: "#a9d4ff" },
  { base: "#7e4d29", detalhe: "#e4b47c", atmosfera: "#ffe2b8" },
  { base: "#435875", detalhe: "#bfd4ec", atmosfera: "#e3f0ff" },
  { base: "#322b38", detalhe: "#b36b43", atmosfera: "#f2ac79" },
];

const SHADER_VERTICE_CORPO = /* glsl */ `
  varying vec3 vNormalObjeto;
  varying vec3 vNormalMundo;
  varying vec3 vPosicaoMundo;

  void main() {
    vNormalObjeto = normalize(position);
    vNormalMundo = normalize(mat3(modelMatrix) * normal);
    vec4 mundo = modelMatrix * vec4(position, 1.0);
    vPosicaoMundo = mundo.xyz;
    gl_Position = projectionMatrix * viewMatrix * mundo;
  }
`;

const SHADER_FRAGMENTO_PLANETA = /* glsl */ `
  uniform float tempo;
  uniform float semente;
  uniform float destaque;
  uniform vec3 corBase;
  uniform vec3 corDetalhe;
  uniform vec3 corAtmosfera;

  varying vec3 vNormalObjeto;
  varying vec3 vNormalMundo;
  varying vec3 vPosicaoMundo;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float ruido3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  void main() {
    vec3 coord = vNormalObjeto * 3.4 + vec3(semente * 0.013, tempo * 0.015, semente * 0.021);
    float f1 = ruido3D(coord);
    float f2 = ruido3D(coord * 2.3 + 4.1);
    float faixas = 0.5 + 0.5 * sin(vNormalObjeto.y * 8.5 + f1 * 3.2);
    float padrao = mix(f1 * 0.65 + f2 * 0.35, faixas, fract(semente * 0.37));

    vec3 superficie = mix(corBase, corDetalhe, smoothstep(0.32, 0.72, padrao));
    vec3 normal = normalize(vNormalMundo);
    vec3 dirLuz = normalize(-vPosicaoMundo);
    vec3 dirVisao = normalize(cameraPosition - vPosicaoMundo);

    // Iluminação vinda do disco do buraco negro central + borda atmosférica Fresnel.
    float difusa = smoothstep(-0.25, 0.85, dot(normal, dirLuz));
    float fresnel = pow(1.0 - max(dot(normal, dirVisao), 0.0), 2.8);
    float fatorDestaque = destaque > 1.5 ? 1.55 : (destaque > 0.5 ? 1.25 : (destaque < -0.5 ? 0.38 : 1.0));

    vec3 corIluminada = superficie * (0.16 + 0.92 * difusa) + corAtmosfera * fresnel * (0.58 + 0.38 * difusa);
    if (destaque > 0.5) corIluminada += corAtmosfera * fresnel * 0.65;
    gl_FragColor = vec4(corIluminada * fatorDestaque, destaque < -0.5 ? 0.45 : 1.0);
  }
`;

const SHADER_FRAGMENTO_SUPERNOVA = /* glsl */ `
  uniform float tempo;
  uniform float semente;
  uniform float destaque;
  uniform vec3 corNucleo;
  uniform vec3 corNebulosa;

  varying vec3 vNormalObjeto;
  varying vec3 vNormalMundo;
  varying vec3 vPosicaoMundo;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float ruido3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  void main() {
    vec3 dirVisao = normalize(cameraPosition - vPosicaoMundo);
    vec3 normal = normalize(vNormalMundo);
    float borda = pow(1.0 - abs(dot(normal, dirVisao)), 1.65);

    vec3 p = vNormalObjeto * 4.2 + vec3(tempo * 0.18, -tempo * 0.12, semente * 0.07);
    float filamentos = ruido3D(p) * 0.65 + ruido3D(p * 2.2) * 0.35;
    float pulso = 0.88 + 0.12 * sin(tempo * 1.9 + semente);
    float fatorDestaque = destaque > 1.5 ? 1.55 : (destaque > 0.5 ? 1.25 : (destaque < -0.5 ? 0.28 : 1.0));

    float intensidade = (0.35 + borda * 0.95) * smoothstep(0.24, 0.85, filamentos) * pulso * fatorDestaque;
    vec3 cor = mix(corNebulosa, corNucleo, borda * 0.5 + filamentos * 0.45);
    gl_FragColor = vec4(cor * intensidade * 1.25, clamp(intensidade, 0.0, 0.85));
  }
`;

const SHADER_VERTICE_ANEL = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHADER_FRAGMENTO_ANEL = /* glsl */ `
  uniform float raioInterno;
  uniform float raioExterno;
  uniform float destaque;
  uniform vec3 corAnel;
  varying vec2 vPos;

  void main() {
    float r = length(vPos);
    float t = clamp((r - raioInterno) / (raioExterno - raioInterno), 0.0, 1.0);
    float borda = smoothstep(0.0, 0.16, t) * (1.0 - smoothstep(0.75, 1.0, t));
    float faixas = 0.55 + 0.45 * sin(t * 28.0);
    float fator = destaque < -0.5 ? 0.25 : (destaque > 0.5 ? 1.35 : 1.0);
    float alfa = borda * faixas * 0.58 * fator;
    if (alfa < 0.01) discard;
    gl_FragColor = vec4(corAnel * alfa * 1.35, alfa);
  }
`;

/** Constrói mini planetas e supernovas 3D para notas muito conectadas. */
export function criarCorposCelestes3D(grafo: GrafoDoCofre): CorposCelestes3D {
  const grupo = new Group();
  const objetosRaycast: Mesh[] = [];
  const itens: ItemCeleste[] = [];
  const limiarHub = calcularLimiarDeHub(grafo.nos);

  const geometriaEsfera = new SphereGeometry(1, 36, 28);
  const geometriaAnel = new RingGeometry(1.36, 2.24, 64, 1);

  grafo.nos.forEach((no, indice) => {
    const forma = classificarCorpoCeleste(no, limiarHub);
    if (forma === "estrela") return;

    const semente = sementeDoCaminho(no.caminho);
    const materiasDoItem: ShaderMaterial[] = [];

    if (forma === "planeta") {
      const raio = 1.05 + Math.min(no.conexoes, 32) * 0.13;
      const paleta = PALETAS_DE_PLANETAS[semente % PALETAS_DE_PLANETAS.length];
      const materialPlaneta = new ShaderMaterial({
        uniforms: {
          tempo: { value: 0 },
          semente: { value: (semente % 997) + 1 },
          destaque: { value: 0 },
          corBase: { value: new Color(paleta.base) },
          corDetalhe: { value: new Color(paleta.detalhe) },
          corAtmosfera: { value: new Color(paleta.atmosfera) },
        },
        vertexShader: SHADER_VERTICE_CORPO,
        fragmentShader: SHADER_FRAGMENTO_PLANETA,
        transparent: true,
        depthWrite: true,
      });
      const malha = new Mesh(geometriaEsfera, materialPlaneta);
      malha.position.set(...no.posicao);
      malha.scale.setScalar(raio);
      malha.renderOrder = 3;
      malha.userData.indiceDaNota = indice;
      materiasDoItem.push(materialPlaneta);

      // Metade dos mini planetas ganha um anel inclinado.
      if ((semente >>> 3) % 2 === 0) {
        const materialAnel = new ShaderMaterial({
          uniforms: {
            raioInterno: { value: 1.36 },
            raioExterno: { value: 2.24 },
            destaque: { value: 0 },
            corAnel: { value: new Color(paleta.atmosfera) },
          },
          vertexShader: SHADER_VERTICE_ANEL,
          fragmentShader: SHADER_FRAGMENTO_ANEL,
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          blending: AdditiveBlending,
        });
        const anel = new Mesh(geometriaAnel, materialAnel);
        anel.rotation.set(Math.PI / 2.4, (semente % 10) * 0.12, 0.25);
        malha.add(anel);
        materiasDoItem.push(materialAnel);
      }

      grupo.add(malha);
      objetosRaycast.push(malha);
      itens.push({
        indice,
        caminho: no.caminho,
        forma: "planeta",
        corPadraoBase: new Color(paleta.base),
        corPadraoDetalhe: new Color(paleta.detalhe),
        corPadraoAtmosfera: new Color(paleta.atmosfera),
        malhaPrincipal: malha,
        materiais: materiasDoItem,
        velocidadeRotacao: 0.14 + (semente % 5) * 0.04,
      });
      return;
    }

    // Supernova: casca nebular ionizada + onda de choque ao redor do núcleo estelar.
    const raio = 1.65 + Math.min(no.conexoes, 32) * 0.16;
    const supernovaAzul = (semente >>> 2) % 2 === 0;
    const corNucleoPadrao = new Color("#fff3dd");
    const corNebulosaPadrao = new Color(supernovaAzul ? "#7ab8ff" : "#f0a564");
    const corOndaPadrao = new Color(supernovaAzul ? "#99cbff" : "#ffd29b");
    const materialCasca = new ShaderMaterial({
      uniforms: {
        tempo: { value: 0 },
        semente: { value: (semente % 997) + 1 },
        destaque: { value: 0 },
        corNucleo: { value: corNucleoPadrao.clone() },
        corNebulosa: { value: corNebulosaPadrao.clone() },
      },
      vertexShader: SHADER_VERTICE_CORPO,
      fragmentShader: SHADER_FRAGMENTO_SUPERNOVA,
      transparent: true,
      depthWrite: false,
      side: BackSide,
      blending: AdditiveBlending,
    });
    const malha = new Mesh(geometriaEsfera, materialCasca);
    malha.position.set(...no.posicao);
    malha.scale.setScalar(raio);
    malha.renderOrder = 3;
    malha.userData.indiceDaNota = indice;
    materiasDoItem.push(materialCasca);

    const materialOnda = new ShaderMaterial({
      uniforms: {
        raioInterno: { value: 1.36 },
        raioExterno: { value: 2.24 },
        destaque: { value: 0 },
        corAnel: { value: corOndaPadrao.clone() },
      },
      vertexShader: SHADER_VERTICE_ANEL,
      fragmentShader: SHADER_FRAGMENTO_ANEL,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
    });
    const onda = new Mesh(geometriaAnel, materialOnda);
    onda.rotation.set((semente % 7) * 0.35, (semente % 5) * 0.4, 0.3);
    onda.scale.setScalar(0.75);
    malha.add(onda);
    materiasDoItem.push(materialOnda);

    grupo.add(malha);
    objetosRaycast.push(malha);
    itens.push({
      indice,
      caminho: no.caminho,
      forma: "supernova",
      corPadraoBase: corNucleoPadrao,
      corPadraoDetalhe: corNebulosaPadrao,
      corPadraoAtmosfera: corOndaPadrao,
      malhaPrincipal: malha,
      materiais: materiasDoItem,
      velocidadeRotacao: 0.22,
    });
  });

  return {
    grupo,
    objetosRaycast,
    atualizarCores(coresPersonalizadas) {
      for (const item of itens) {
        const hex = coresPersonalizadas[item.caminho];
        if (item.forma === "planeta") {
          const mat = item.materiais[0];
          if (hex) {
            const c = new Color(hex);
            mat.uniforms.corBase.value.copy(c).multiplyScalar(0.42);
            mat.uniforms.corDetalhe.value.copy(c);
            mat.uniforms.corAtmosfera.value.copy(c).lerp(new Color("#ffffff"), 0.38);
            if (item.materiais[1]) item.materiais[1].uniforms.corAnel.value.copy(mat.uniforms.corAtmosfera.value);
          } else {
            mat.uniforms.corBase.value.copy(item.corPadraoBase);
            mat.uniforms.corDetalhe.value.copy(item.corPadraoDetalhe);
            mat.uniforms.corAtmosfera.value.copy(item.corPadraoAtmosfera);
            if (item.materiais[1]) item.materiais[1].uniforms.corAnel.value.copy(item.corPadraoAtmosfera);
          }
        } else {
          const mat = item.materiais[0];
          if (hex) {
            const c = new Color(hex);
            mat.uniforms.corNebulosa.value.copy(c);
            mat.uniforms.corNucleo.value.copy(c).lerp(new Color("#ffffff"), 0.55);
            if (item.materiais[1]) item.materiais[1].uniforms.corAnel.value.copy(c);
          } else {
            mat.uniforms.corNucleo.value.copy(item.corPadraoBase);
            mat.uniforms.corNebulosa.value.copy(item.corPadraoDetalhe);
            if (item.materiais[1]) item.materiais[1].uniforms.corAnel.value.copy(item.corPadraoAtmosfera);
          }
        }
      }
    },
    atualizarDestaques(indiceAtivo, vizinhosAtivos, buscaAtiva, indicesEncontrados) {
      for (const item of itens) {
        let valor = 0;
        if (indiceAtivo !== null) {
          if (item.indice === indiceAtivo) valor = 2;
          else if (vizinhosAtivos.has(item.indice)) valor = 1;
          else valor = buscaAtiva && indicesEncontrados.has(item.indice) ? 0.4 : -1;
        } else if (buscaAtiva) {
          valor = indicesEncontrados.has(item.indice) ? 1.5 : -1;
        }
        for (const material of item.materiais) {
          material.uniforms.destaque.value = valor;
        }
      }
    },
    animar(tempoEmSegundos) {
      for (const item of itens) {
        item.malhaPrincipal.rotation.y = tempoEmSegundos * item.velocidadeRotacao;
        const material = item.materiais[0];
        if (material?.uniforms.tempo) material.uniforms.tempo.value = tempoEmSegundos;
      }
    },
    destruir() {
      geometriaEsfera.dispose();
      geometriaAnel.dispose();
      for (const item of itens) {
        for (const material of item.materiais) material.dispose();
      }
    },
  };
}
