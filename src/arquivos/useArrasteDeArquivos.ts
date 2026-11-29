// Controla arraste e soltura de arquivos e pastas na árvore do explorador usando Pointer Events,
// evitando bloqueios de DnD nativo no WebView2 e mantendo clique normal sem falsos disparos.

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { NoArvore } from "../cofre/chamadasCofre";

export interface EstadoDeArraste {
  no: NoArvore;
  x: number;
  y: number;
}

const DISTANCIA_MINIMA_ARRASTE_PX = 6;

function normalizarParaComparacao(caminho: string): string {
  const comBarras = caminho.replace(/\\/g, "/").replace(/\/+$/, "");
  return /^[a-z]:\//i.test(comBarras) ? comBarras.toLowerCase() : comBarras;
}

function pastaPaiDe(caminho: string): string {
  const comBarras = caminho.replace(/\\/g, "/").replace(/\/+$/, "");
  const ultimoCorte = comBarras.lastIndexOf("/");
  return ultimoCorte <= 0 ? comBarras : comBarras.slice(0, ultimoCorte);
}

/** Confere se `pastaDestino` pode receber `origem` sem duplicar a pasta atual nem criar ciclo. */
export function destinoDeArrasteValido(origem: NoArvore, pastaDestino: string): boolean {
  const destinoNorm = normalizarParaComparacao(pastaDestino);
  const paiAtualNorm = normalizarParaComparacao(pastaPaiDe(origem.caminho));
  if (!destinoNorm || destinoNorm === paiAtualNorm) return false;

  if (origem.pasta) {
    const origemNorm = normalizarParaComparacao(origem.caminho);
    if (destinoNorm === origemNorm || destinoNorm.startsWith(`${origemNorm}/`)) {
      return false;
    }
  }
  return true;
}

interface Parametros {
  aoMoverItem: (caminhoOrigem: string, pastaDestino: string) => Promise<void> | void;
}

/** Coordena início de arraste, alvo destacado sob o ponteiro e execução da movimentação. */
export function useArrasteDeArquivos({ aoMoverItem }: Parametros) {
  const [arrastando, setArrastando] = useState<EstadoDeArraste | null>(null);
  const [pastaDestinoHover, setPastaDestinoHover] = useState<string | null>(null);
  const suprimirProximoCliqueRef = useRef(false);
  const aoMoverAtualRef = useRef(aoMoverItem);
  aoMoverAtualRef.current = aoMoverItem;

  useEffect(() => {
    return () => {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, []);

  const iniciarArraste = useCallback((no: NoArvore, evento: ReactPointerEvent<HTMLElement>) => {
    if (evento.button !== 0) return;
    const alvo = evento.target as HTMLElement | null;
    if (alvo?.closest(".arvore-linha-opcoes")) return;

    const origemX = evento.clientX;
    const origemY = evento.clientY;
    let ativouArraste = false;
    let destinoAtual: string | null = null;

    function detectarDestino(x: number, y: number): string | null {
      const elemento = document.elementFromPoint(x, y) as HTMLElement | null;
      const recipienteDestino = elemento?.closest("[data-pasta-destino]") as HTMLElement | null;
      const pastaDestino = recipienteDestino?.dataset.pastaDestino ?? null;
      if (!pastaDestino) return null;
      return destinoDeArrasteValido(no, pastaDestino) ? pastaDestino : null;
    }

    function aoMover(movimento: PointerEvent) {
      if (!ativouArraste) {
        const distancia = Math.hypot(movimento.clientX - origemX, movimento.clientY - origemY);
        if (distancia < DISTANCIA_MINIMA_ARRASTE_PX) return;
        ativouArraste = true;
        document.body.style.userSelect = "none";
        document.body.style.cursor = "grabbing";
      }

      const proximoDestino = detectarDestino(movimento.clientX, movimento.clientY);
      destinoAtual = proximoDestino;
      setPastaDestinoHover(proximoDestino);
      setArrastando({ no, x: movimento.clientX, y: movimento.clientY });
    }

    function encerrar() {
      window.removeEventListener("pointermove", aoMover);
      window.removeEventListener("pointerup", encerrar);
      window.removeEventListener("pointercancel", encerrar);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";

      if (ativouArraste) {
        suprimirProximoCliqueRef.current = true;
        window.setTimeout(() => {
          suprimirProximoCliqueRef.current = false;
        }, 80);

        const destinoFinal = destinoAtual;
        if (destinoFinal) {
          void aoMoverAtualRef.current(no.caminho, destinoFinal);
        }
      }

      setArrastando(null);
      setPastaDestinoHover(null);
    }

    window.addEventListener("pointermove", aoMover);
    window.addEventListener("pointerup", encerrar);
    window.addEventListener("pointercancel", encerrar);
  }, []);

  const deveIgnorarClique = useCallback(() => suprimirProximoCliqueRef.current, []);

  return {
    arrastando,
    pastaDestinoHover,
    iniciarArraste,
    deveIgnorarClique,
  };
}
