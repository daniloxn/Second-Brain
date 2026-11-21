// Textos curtos tirados do PROJETO.md para os cartões de projeto. Funções puras.

import type { ProjetoDoCofre } from "./contratoProjetos";

/** Limite de caracteres da descrição no cartão. */
const TAMANHO_MAXIMO_DA_DESCRICAO = 140;

/**
 * Primeira linha de texto do PROJETO.md que não é título, lista, citação nem linha vazia.
 * Devolve texto vazio se não houver.
 */
export function descricaoDoProjeto(projeto: ProjetoDoCofre): string {
  const linhaDeTexto = projeto.projeto
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .find((linha) => linha && !/^(#|[-*>|`]|\d+\.)/.test(linha));
  if (!linhaDeTexto) return "";
  return linhaDeTexto.length > TAMANHO_MAXIMO_DA_DESCRICAO ? `${linhaDeTexto.slice(0, TAMANHO_MAXIMO_DA_DESCRICAO).trimEnd()}…` : linhaDeTexto;
}
