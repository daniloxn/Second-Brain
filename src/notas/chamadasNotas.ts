// Chamadas ao backend da funcionalidade notas: ler, salvar, criar, listar e backlinks.
// Os tipos abaixo espelham as structs de src-tauri/src/notas/.

import { invoke } from "@tauri-apps/api/core";

/** Uma nota do índice: nome sem extensão e caminho completo. */
export interface NotaIndice {
  nome: string;
  caminho: string;
}

/** Uma linha de outra nota que aponta para a nota aberta. */
export interface Backlink {
  nome: string;
  caminho: string;
  linha: number;
  trecho: string;
}

/** Pasta, relativa à raiz do cofre, onde as notas novas são criadas (PLANO.md, seção 3). */
export const PASTA_RELATIVA_DAS_NOVAS_NOTAS = "notas/anotacoes";

/** Todas as notas do cofre, em ordem alfabética. */
export const listarNotas = () => invoke<NotaIndice[]>("listar_notas");

/** Texto de uma nota e a versão do arquivo no momento da leitura (data de modificação em ms). */
export interface NotaLida {
  texto: string;
  versao: number;
}

/** Resultado de um salvamento. `gravado: false` quer dizer que a nota mudou no disco depois da versão conhecida. */
export interface ResultadoDoSalvamento {
  gravado: boolean;
  versao: number;
}

/** Texto completo de uma nota, com a versão do arquivo. */
export const lerNota = (caminhoDaNota: string) =>
  invoke<NotaLida>("ler_nota", { caminho: caminhoDaNota });

/** Grava o texto inteiro da nota só se ela ainda estiver na `versaoConhecida`. */
export const salvarNota = (caminhoDaNota: string, textoDaNota: string, versaoConhecida: number) =>
  invoke<ResultadoDoSalvamento>("salvar_nota", {
    caminho: caminhoDaNota,
    conteudo: textoDaNota,
    versaoConhecida,
  });

/** Guarda um texto que não pôde ser salvo, em `_sistema/conflitos/`. Devolve o caminho da cópia. */
export const guardarCopiaDoConflito = (caminhoDaNota: string, textoDaNota: string) =>
  invoke<string>("guardar_copia_do_conflito", { caminho: caminhoDaNota, conteudo: textoDaNota });

/** Cria uma nota com título inicial na pasta indicada e devolve o caminho do arquivo. */
export const criarNota = (pastaDeDestino: string, nomeDaNota: string) =>
  invoke<string>("criar_nota", { pasta: pastaDeDestino, nome: nomeDaNota });

/** Notas que contêm wikilinks para a nota indicada. */
export const backlinksDaNota = (caminhoDaNota: string) =>
  invoke<Backlink[]>("backlinks", { caminho: caminhoDaNota });

/** Revisão salva no histórico local de uma nota. */
export interface VersaoDaNota {
  id: string;
  dataHoraMs: number;
  tamanhoBytes: number;
  previa: string;
}

/** Marcadores e cores personalizadas salvos pelo aplicativo para as notas. */
export interface MetadadosDasNotas {
  marcadores: string[];
  cores: Record<string, string>;
}

/** Lista as versões históricas de uma nota, da mais recente para a mais antiga. */
export const listarVersoesDaNota = (caminhoDaNota: string) =>
  invoke<VersaoDaNota[]>("listar_versoes_da_nota", { caminho: caminhoDaNota });

/** Lê o texto completo de uma versão histórica. */
export const lerVersaoDaNota = (caminhoDaNota: string, idVersao: string) =>
  invoke<string>("ler_versao_da_nota", { caminho: caminhoDaNota, idVersao });

/** Restaura uma versão histórica e devolve o novo conteúdo e timestamp do disco. */
export const restaurarVersaoDaNota = (caminhoDaNota: string, idVersao: string) =>
  invoke<NotaLida>("restaurar_versao_da_nota", { caminho: caminhoDaNota, idVersao });

/** Carrega os marcadores e cores configurados pelo usuário. */
export const obterMetadadosNotas = () =>
  invoke<MetadadosDasNotas>("obter_metadados_notas");

/** Marca ou desmarca uma nota nos marcadores. */
export const alternarMarcadorNota = (caminhoDaNota: string) =>
  invoke<MetadadosDasNotas>("alternar_marcador_nota", { caminho: caminhoDaNota });

/** Define ou remove a cor hexadecimal de uma nota ou pasta. */
export const definirCorNota = (caminho: string, cor: string | null) =>
  invoke<MetadadosDasNotas>("definir_cor_nota", { caminho, cor });
