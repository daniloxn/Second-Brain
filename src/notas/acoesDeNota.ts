// Ações de nota que combinam backend e regras do app: criar nota na pasta selecionada
// e abrir a nota de um link (relativo `.md` ou `[[wikilink]]`), criando-a se ainda não existir.

import { criarNota, listarNotas, type NotaIndice } from "./chamadasNotas";
import { acharNotaPeloNome, caminhoRelativoAoCofre, nomeDaNotaNoAlvo } from "./nomesDeNota";

/** Caminho absoluto onde novas notas são criadas na pasta escolhida. */
export function pastaDasNovasNotas(pastaDoCofre: string): string {
  return pastaDoCofre;
}

/**
 * Cria uma nota nova com o nome digitado na raiz da pasta selecionada.
 * Devolve o caminho da nota criada. Lança erro com a mensagem do backend se o nome for inválido.
 */
export function criarNovaNotaNaPastaPadrao(pastaDoCofre: string, nomeDigitado: string): Promise<string> {
  return criarNota(pastaDasNovasNotas(pastaDoCofre), nomeDigitado);
}

/** Resolve um destino relativo (como `../Nota.md`) em relação à nota aberta e compara com o índice. */
function acharNotaPorCaminhoRelativo(
  notas: NotaIndice[],
  pastaDoCofre: string,
  alvoDoLink: string,
  caminhoDaNotaAtual?: string | null,
): NotaIndice | undefined {
  if (!alvoDoLink.includes("/") && !alvoDoLink.includes("\\")) return undefined;
  const pastaAtualRelativa = caminhoDaNotaAtual
    ? caminhoRelativoAoCofre(caminhoDaNotaAtual, pastaDoCofre).split(/[\\/]/).slice(0, -1)
    : [];

  const partes = [...pastaAtualRelativa];
  for (const segmento of alvoDoLink.replace(/\\/g, "/").split("/")) {
    if (!segmento || segmento === ".") continue;
    if (segmento === "..") {
      if (partes.length > 0) partes.pop();
    } else {
      partes.push(segmento);
    }
  }
  const caminhoAlvoRelativo = partes.join("/").replace(/\.md$/i, "").toLowerCase();
  return notas.find((nota) => {
    const rel = caminhoRelativoAoCofre(nota.caminho, pastaDoCofre).replace(/\\/g, "/").replace(/\.md$/i, "").toLowerCase();
    return rel === caminhoAlvoRelativo;
  });
}

/**
 * Caminho da nota que um wikilink ou link `.md` aponta. Tenta caminho relativo primeiro,
 * depois busca pelo nome no cofre e só cria uma nota nova se ela não existir.
 */
export async function abrirOuCriarNotaPeloLink(
  pastaDoCofre: string,
  alvoDoLink: string,
  caminhoDaNotaAtual?: string | null,
): Promise<string> {
  const notasAtuais = await listarNotas();
  const porCaminho = acharNotaPorCaminhoRelativo(notasAtuais, pastaDoCofre, alvoDoLink, caminhoDaNotaAtual);
  if (porCaminho) return porCaminho.caminho;

  const nomeDaNota = nomeDaNotaNoAlvo(alvoDoLink);
  const notaExistente = acharNotaPeloNome(notasAtuais, nomeDaNota);
  if (notaExistente) return notaExistente.caminho;
  return criarNota(pastaDasNovasNotas(pastaDoCofre), nomeDaNota);
}
