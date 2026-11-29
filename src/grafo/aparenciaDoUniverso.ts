// Paleta estelar, classificação entre estrela, mini planeta e supernova, e escala por conexões.
// Não cria objetos Three.js nem altera notas; apenas define aparência determinística.

import { Color } from "three";
import type { NoDoGrafo } from "./contratoGrafo";

export type FormaCeleste = "estrela" | "planeta" | "supernova";

const CORES_ESTELARES_DAS_CONSTELACOES = [
  "#b8d4f5",
  "#eef4ff",
  "#d8e5f8",
  "#ffe8c8",
  "#9ec2ee",
  "#f6efe4",
  "#a9c7e8",
];

const COR_ESTRELA_PADRAO = "#c7dcf5";
const TAMANHO_BASE_DA_ESTRELA = 4.2;
const GANHO_POR_CONEXOES = 3.6;

export type PaletaEstelar = Map<string, Color>;

/** Hash determinístico FNV-1a para sortear planetas/supernovas de forma estável por nota. */
export function sementeDoCaminho(caminho: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < caminho.length; i++) {
    hash ^= caminho.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Define a quantidade mínima de conexões para uma estrela evoluir em planeta ou supernova. */
export function calcularLimiarDeHub(nos: NoDoGrafo[]): number {
  let maximo = 0;
  for (const no of nos) {
    if (no.conexoes > maximo) maximo = no.conexoes;
  }
  return maximo >= 8 ? 4 : 3;
}

/** Classifica a nota em estrela comum, mini planeta ou supernova conforme suas ligações. */
export function classificarCorpoCeleste(no: NoDoGrafo, limiarHub: number): FormaCeleste {
  if (no.conexoes < limiarHub) return "estrela";
  return sementeDoCaminho(no.caminho) % 2 === 0 ? "planeta" : "supernova";
}

/** Associa cada pasta do cofre a uma temperatura de cor estelar consistente. */
export function criarPaletaEstelar(pastasEmOrdem: string[]): PaletaEstelar {
  const paleta: PaletaEstelar = new Map();
  pastasEmOrdem.forEach((pasta, indice) => {
    const corHex = CORES_ESTELARES_DAS_CONSTELACOES[indice % CORES_ESTELARES_DAS_CONSTELACOES.length];
    paleta.set(pasta, new Color(corHex));
  });
  return paleta;
}

/** Devolve a cor da estrela correspondente à pasta da nota. */
export function corDaEstrela(no: NoDoGrafo, paleta: PaletaEstelar): Color {
  return paleta.get(no.pasta)?.clone() ?? new Color(COR_ESTRELA_PADRAO);
}

/** Calcula o tamanho aparente do ponto estelar conforme conexões e tipo celeste. */
export function tamanhoDaEstrela(no: NoDoGrafo, forma: FormaCeleste): number {
  if (forma === "planeta") return 0;
  if (forma === "supernova") return 14.5 + Math.sqrt(no.conexoes) * 3.4;
  return TAMANHO_BASE_DA_ESTRELA + Math.pow(no.conexoes, 0.72) * GANHO_POR_CONEXOES;
}
