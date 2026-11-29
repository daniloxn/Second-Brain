// Conversão de wikilinks `[[...]]` e links Markdown `.md` (com ou sem espaços) em links internos clicáveis.

/** Esquema usado nos links internos. O render trata qualquer link com esse prefixo como link de nota. */
export const ESQUEMA_DO_WIKILINK = "wiki:";

export interface LinkDeSaidaDaNota {
  rotulo: string;
  alvo: string;
}

/**
 * Troca `[[nota]]`, `[[nota|rótulo]]` e `[rótulo](caminho/Nota.md)` (inclusive caminhos relativos
 * com espaços, que o CommonMark comum rejeitaria) por links `wiki:` clicáveis.
 */
export function converterWikilinksParaLinks(textoDaNota: string): string {
  const comWikilinks = textoDaNota.replace(/\[\[([^\]\n]+)\]\]/g, (textoOriginal: string, conteudoDoLink: string) => {
    const [alvoBruto, rotuloOpcional] = conteudoDoLink.split("|");
    const alvoSemSecao = alvoBruto.split("#")[0].trim();
    if (!alvoSemSecao) return textoOriginal;
    const rotuloVisivel = (rotuloOpcional ?? alvoSemSecao).trim();
    return `[${rotuloVisivel}](${ESQUEMA_DO_WIKILINK}${encodeURIComponent(alvoSemSecao)})`;
  });

  // Converte links Markdown padrão para `.md` (ex.: `[Métodos](../Métodos e Critérios.md)`).
  return comWikilinks.replace(/(?<!!)\[([^\]\n]+)\]\(([^)\n]+)\)/g, (original: string, rotulo: string, destinoBruto: string) => {
    const destinoLimpo = destinoBruto.trim().replace(/^<|>$/g, "").trim();
    const destinoMinusculo = destinoLimpo.toLowerCase();
    if (
      destinoMinusculo.startsWith(ESQUEMA_DO_WIKILINK) ||
      destinoMinusculo.startsWith("http://") ||
      destinoMinusculo.startsWith("https://") ||
      destinoMinusculo.startsWith("mailto:") ||
      destinoMinusculo.startsWith("#")
    ) {
      return original;
    }
    const semSecao = destinoLimpo.split("#")[0].trim();
    if (!semSecao.toLowerCase().endsWith(".md")) return original;
    const alvoDecodificado = decodeURIComponentSafe(semSecao);
    return `[${rotulo}](${ESQUEMA_DO_WIKILINK}${encodeURIComponent(alvoDecodificado)})`;
  });
}

/** Extrai todos os links únicos que a nota aberta aponta (para o painel lateral de links). */
export function extrairLinksDeSaida(textoDaNota: string): LinkDeSaidaDaNota[] {
  const convertidos = converterWikilinksParaLinks(textoDaNota);
  const vistos = new Set<string>();
  const lista: LinkDeSaidaDaNota[] = [];
  const regex = /\[([^\]\n]+)\]\(wiki:([^)\n]+)\)/g;
  for (const match of convertidos.matchAll(regex)) {
    const rotulo = match[1].trim();
    const alvo = decodeURIComponentSafe(match[2]);
    const chave = alvo.toLowerCase();
    if (!alvo || vistos.has(chave)) continue;
    vistos.add(chave);
    lista.push({ rotulo, alvo });
  }
  return lista;
}

/** Alvo original de um link `wiki:` a partir do href já convertido. */
export function alvoDoHrefWiki(hrefWiki: string): string {
  return decodeURIComponentSafe(hrefWiki.slice(ESQUEMA_DO_WIKILINK.length));
}

function decodeURIComponentSafe(texto: string): string {
  try {
    return decodeURIComponent(texto);
  } catch {
    return texto;
  }
}
