// Atrasa o fechamento do painel sobreposto até a animação de saída terminar.
// Não desenha nada nem decide o que acontece ao fechar: só chama o aoFechar recebido na hora certa.

import { useCallback, useEffect, useRef, useState } from "react";

/** Igual à duração de universo-sobreposicao-sair em grafo-universo.css; mude os dois juntos. */
const DURACAO_DA_SAIDA_MS = 200;

/** Devolve se o painel está saindo e a função que inicia a saída animada. */
export function useFechamentoAnimado(aoFechar: () => void) {
  const [fechando, setFechando] = useState(false);
  // O pai recria aoFechar a cada render; a referência evita reiniciar o temporizador no meio da saída.
  const aoFecharAtual = useRef(aoFechar);
  aoFecharAtual.current = aoFechar;

  const fecharComAnimacao = useCallback(() => {
    // Com movimento reduzido o CSS não anima, então não há o que esperar.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      aoFecharAtual.current();
      return;
    }
    setFechando(true);
  }, []);

  useEffect(() => {
    if (!fechando) return;
    const temporizador = window.setTimeout(() => aoFecharAtual.current(), DURACAO_DA_SAIDA_MS);
    return () => window.clearTimeout(temporizador);
  }, [fechando]);

  return { fechando, fecharComAnimacao };
}
