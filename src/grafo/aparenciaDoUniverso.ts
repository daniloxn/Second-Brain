// Paleta estelar das constelações e escala do tamanho das estrelas por quantidade de ligações.
// Não cria objetos Three.js nem altera notas; apenas define aparência determinística.

import { Color } from "three";
import type { NoDoGrafo } from "./contratoGrafo";

const CORES_ESTELARES_DAS_CONSTELACOES = [
  "#b8d4f5",
  "#eef4ff",
  "#d8e5f8",
  "#ffe8c8",
  "#9ec2ee",
  "#f6efe4",
  "#a9c7e8",
];

/** Acima disso o custo por pixel cresce mais que o ganho de nitidez em telas com escala alta. */
const RAZAO_DE_PIXEL_MAXIMA_DO_UNIVERSO = 1.5;

const COR_ESTRELA_PADRAO = "#c7dcf5";
const TAMANHO_BASE_DA_ESTRELA = 4.4;
const GANHO_POR_CONEXOES = 3.9;

export type PaletaEstelar = Map<string, Color>;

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

/** Calcula o tamanho aparente da estrela proporcional à quantidade de ligações da nota. */
export function tamanhoDaEstrela(no: NoDoGrafo): number {
  return TAMANHO_BASE_DA_ESTRELA + Math.pow(no.conexoes, 0.75) * GANHO_POR_CONEXOES;
}

/** Densidade de pixels usada pelo renderizador e pelo tamanho dos pontos; os dois precisam ser iguais. */
export function razaoDePixelDoUniverso(): number {
  return Math.min(window.devicePixelRatio || 1, RAZAO_DE_PIXEL_MAXIMA_DO_UNIVERSO);
}
