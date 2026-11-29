// Ouve alterações externas na pasta aberta (via observador nativo do Rust) e também
// confere a assinatura do cofre ao voltar o foco para a janela.

import { listen } from "@tauri-apps/api/event";
import { assinaturaDoCofre } from "./chamadasCofre";

const EVENTO_ALTERACAO_EXTERNA = "cofre://alteracao-externa";

function ambienteTauriAtivo(): boolean {
  if (typeof window === "undefined") return false;
  const janela = window as unknown as { __TAURI_INTERNALS__?: { invoke?: unknown } };
  return typeof janela.__TAURI_INTERNALS__?.invoke === "function";
}

/**
 * Inscreve um retorno chamado sempre que arquivos ou pastas mudarem fora do app.
 * Devolve função de limpeza segura para uso em `useEffect`.
 */
export function assinarAlteracoesExternas(
  pastaDoCofre: string | null,
  aoDetectarMudanca: (novaAssinatura?: string) => Promise<void> | void,
): () => void {
  if (!pastaDoCofre || typeof window === "undefined") return () => {};

  let encerrado = false;
  let ultimaAssinaturaConhecida: string | null = null;
  let verificacaoPendente = false;
  let desinscreverEventoTauri: (() => void) | null = null;

  async function inicializarAssinatura() {
    try {
      const inicial = await assinaturaDoCofre();
      if (!encerrado && typeof inicial === "string") {
        ultimaAssinaturaConhecida = inicial;
      }
    } catch {
      // Ignora em previews fora do runtime Tauri completo.
    }
  }

  async function verificarAssinaturaAoFocar() {
    if (encerrado || verificacaoPendente) return;
    verificacaoPendente = true;
    try {
      const atual = await assinaturaDoCofre();
      if (encerrado || typeof atual !== "string") return;
      if (ultimaAssinaturaConhecida !== null && atual === ultimaAssinaturaConhecida) return;
      ultimaAssinaturaConhecida = atual;
      await aoDetectarMudanca(atual);
    } catch {
      // Ignora caso o comando não esteja disponível no navegador.
    } finally {
      verificacaoPendente = false;
    }
  }

  void inicializarAssinatura();

  if (ambienteTauriAtivo()) {
    void listen(EVENTO_ALTERACAO_EXTERNA, () => {
      if (encerrado) return;
      void assinaturaDoCofre()
        .then((novaAssinatura) => {
          if (!encerrado && typeof novaAssinatura === "string") {
            ultimaAssinaturaConhecida = novaAssinatura;
          }
          return aoDetectarMudanca(typeof novaAssinatura === "string" ? novaAssinatura : undefined);
        })
        .catch(() => aoDetectarMudanca());
    })
      .then((desinscrever) => {
        if (encerrado) {
          desinscrever();
        } else {
          desinscreverEventoTauri = desinscrever;
        }
      })
      .catch(() => {});
  }

  function aoFocarJanela() {
    void verificarAssinaturaAoFocar();
  }

  function aoMudarVisibilidade() {
    if (document.visibilityState === "visible") {
      void verificarAssinaturaAoFocar();
    }
  }

  window.addEventListener("focus", aoFocarJanela);
  document.addEventListener("visibilitychange", aoMudarVisibilidade);

  return () => {
    encerrado = true;
    desinscreverEventoTauri?.();
    window.removeEventListener("focus", aoFocarJanela);
    document.removeEventListener("visibilitychange", aoMudarVisibilidade);
  };
}
