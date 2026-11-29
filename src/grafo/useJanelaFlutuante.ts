// Controla posição, tamanho, arraste, redimensionamento pelas bordas/cantos e maximização
// do painel flutuante sobreposto ao universo 3D, mantendo os limites dentro da janela.

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

export interface GeometriaDaJanela {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export type DirecaoRedimensionamento = "n" | "s" | "l" | "o" | "no" | "nl" | "so" | "sl";

const CHAVE_PERSISTENCIA = "segundo-cerebro:geometria-painel-v1";
const MARGEM_DA_BORDA = 10;
const LARGURA_MINIMA = 420;
const ALTURA_MINIMA = 320;

function limitesDaViewport() {
  const larguraTela = typeof window === "undefined" ? 1280 : window.innerWidth;
  const alturaTela = typeof window === "undefined" ? 800 : window.innerHeight;
  return { larguraTela, alturaTela };
}

function geometriaPadrao(): GeometriaDaJanela {
  const { larguraTela, alturaTela } = limitesDaViewport();
  const largura = Math.min(1160, Math.max(320, larguraTela - 48));
  const altura = Math.min(780, Math.max(260, alturaTela - 48));
  return {
    x: Math.round((larguraTela - largura) / 2),
    y: Math.round((alturaTela - altura) / 2),
    largura,
    altura,
  };
}

function limitarGeometriaNaTela(geometria: GeometriaDaJanela): GeometriaDaJanela {
  const { larguraTela, alturaTela } = limitesDaViewport();
  const larguraMin = Math.min(LARGURA_MINIMA, Math.max(260, larguraTela - MARGEM_DA_BORDA * 2));
  const alturaMin = Math.min(ALTURA_MINIMA, Math.max(220, alturaTela - MARGEM_DA_BORDA * 2));
  const larguraMax = Math.max(larguraMin, larguraTela - MARGEM_DA_BORDA * 2);
  const alturaMax = Math.max(alturaMin, alturaTela - MARGEM_DA_BORDA * 2);

  const largura = Math.round(Math.min(Math.max(geometria.largura, larguraMin), larguraMax));
  const altura = Math.round(Math.min(Math.max(geometria.altura, alturaMin), alturaMax));
  const x = Math.round(Math.min(Math.max(geometria.x, MARGEM_DA_BORDA), larguraTela - largura - MARGEM_DA_BORDA));
  const y = Math.round(Math.min(Math.max(geometria.y, MARGEM_DA_BORDA), alturaTela - altura - MARGEM_DA_BORDA));

  return { x, y, largura, altura };
}

function carregarGeometriaSalva(): GeometriaDaJanela {
  try {
    const bruto = window.localStorage.getItem(CHAVE_PERSISTENCIA);
    if (!bruto) return geometriaPadrao();
    const lido = JSON.parse(bruto) as Partial<GeometriaDaJanela>;
    if (
      typeof lido.x === "number" &&
      typeof lido.y === "number" &&
      typeof lido.largura === "number" &&
      typeof lido.altura === "number"
    ) {
      return limitarGeometriaNaTela(lido as GeometriaDaJanela);
    }
  } catch {
    // Ignora falha de leitura ou JSON antigo inválido.
  }
  return geometriaPadrao();
}

function salvarGeometria(geometria: GeometriaDaJanela) {
  try {
    window.localStorage.setItem(CHAVE_PERSISTENCIA, JSON.stringify(geometria));
  } catch {
    // Ignora caso armazenamento local não esteja disponível.
  }
}

/** Gerencia movimentação por arraste, 8 alças de redimensionamento e maximização da janela flutuante. */
export function useJanelaFlutuante() {
  const [geometria, setGeometria] = useState<GeometriaDaJanela>(() => carregarGeometriaSalva());
  const [maximizada, setMaximizada] = useState(false);
  const [interagindo, setInteragindo] = useState(false);
  const geometriaAtualRef = useRef(geometria);
  geometriaAtualRef.current = geometria;

  useEffect(() => {
    function aoRedimensionarTela() {
      setGeometria((anterior) => {
        const ajustada = limitarGeometriaNaTela(anterior);
        salvarGeometria(ajustada);
        return ajustada;
      });
    }
    window.addEventListener("resize", aoRedimensionarTela);
    return () => window.removeEventListener("resize", aoRedimensionarTela);
  }, []);

  const iniciarArrasteDaBarra = useCallback(
    (evento: ReactPointerEvent<HTMLElement>) => {
      if (evento.button !== 0) return;
      const alvo = evento.target as HTMLElement | null;
      if (alvo?.closest("button, a, input, select, textarea, [role='tab']")) return;
      evento.preventDefault();

      let base = geometriaAtualRef.current;
      if (maximizada) {
        const { larguraTela } = limitesDaViewport();
        const novaPosX = Math.round(evento.clientX - base.largura / 2);
        base = limitarGeometriaNaTela({
          ...base,
          x: Math.min(Math.max(novaPosX, MARGEM_DA_BORDA), larguraTela - base.largura - MARGEM_DA_BORDA),
          y: MARGEM_DA_BORDA,
        });
        setMaximizada(false);
        setGeometria(base);
      }

      const inicioX = evento.clientX;
      const inicioY = evento.clientY;
      setInteragindo(true);
      document.body.style.userSelect = "none";

      function aoMover(movimento: PointerEvent) {
        const deslocamentoX = movimento.clientX - inicioX;
        const deslocamentoY = movimento.clientY - inicioY;
        const atualizada = limitarGeometriaNaTela({
          ...base,
          x: base.x + deslocamentoX,
          y: base.y + deslocamentoY,
        });
        geometriaAtualRef.current = atualizada;
        setGeometria(atualizada);
      }

      function encerrar() {
        document.body.style.userSelect = "";
        setInteragindo(false);
        salvarGeometria(geometriaAtualRef.current);
        window.removeEventListener("pointermove", aoMover);
        window.removeEventListener("pointerup", encerrar);
        window.removeEventListener("pointercancel", encerrar);
      }

      window.addEventListener("pointermove", aoMover);
      window.addEventListener("pointerup", encerrar);
      window.addEventListener("pointercancel", encerrar);
    },
    [maximizada],
  );

  const iniciarRedimensionamento = useCallback(
    (direcao: DirecaoRedimensionamento, evento: ReactPointerEvent<HTMLElement>) => {
      if (evento.button !== 0) return;
      evento.preventDefault();
      evento.stopPropagation();

      const { larguraTela, alturaTela } = limitesDaViewport();
      const base = maximizada
        ? {
            x: MARGEM_DA_BORDA,
            y: MARGEM_DA_BORDA,
            largura: larguraTela - MARGEM_DA_BORDA * 2,
            altura: alturaTela - MARGEM_DA_BORDA * 2,
          }
        : geometriaAtualRef.current;

      if (maximizada) {
        setMaximizada(false);
        setGeometria(base);
      }

      const inicioX = evento.clientX;
      const inicioY = evento.clientY;
      const larguraMin = Math.min(LARGURA_MINIMA, Math.max(260, larguraTela - MARGEM_DA_BORDA * 2));
      const alturaMin = Math.min(ALTURA_MINIMA, Math.max(220, alturaTela - MARGEM_DA_BORDA * 2));
      setInteragindo(true);
      document.body.style.userSelect = "none";

      function aoMover(movimento: PointerEvent) {
        const dx = movimento.clientX - inicioX;
        const dy = movimento.clientY - inicioY;

        let esquerda = base.x;
        let topo = base.y;
        let direita = base.x + base.largura;
        let baixo = base.y + base.altura;

        if (direcao.includes("o")) {
          esquerda = Math.min(Math.max(base.x + dx, MARGEM_DA_BORDA), direita - larguraMin);
        }
        if (direcao.includes("l")) {
          direita = Math.max(Math.min(base.x + base.largura + dx, larguraTela - MARGEM_DA_BORDA), esquerda + larguraMin);
        }
        if (direcao.includes("n")) {
          topo = Math.min(Math.max(base.y + dy, MARGEM_DA_BORDA), baixo - alturaMin);
        }
        if (direcao.includes("s")) {
          baixo = Math.max(Math.min(base.y + base.altura + dy, alturaTela - MARGEM_DA_BORDA), topo + alturaMin);
        }

        const atualizada = {
          x: Math.round(esquerda),
          y: Math.round(topo),
          largura: Math.round(direita - esquerda),
          altura: Math.round(baixo - topo),
        };
        geometriaAtualRef.current = atualizada;
        setGeometria(atualizada);
      }

      function encerrar() {
        document.body.style.userSelect = "";
        setInteragindo(false);
        salvarGeometria(geometriaAtualRef.current);
        window.removeEventListener("pointermove", aoMover);
        window.removeEventListener("pointerup", encerrar);
        window.removeEventListener("pointercancel", encerrar);
      }

      window.addEventListener("pointermove", aoMover);
      window.addEventListener("pointerup", encerrar);
      window.addEventListener("pointercancel", encerrar);
    },
    [maximizada],
  );

  const alternarMaximizar = useCallback(() => {
    setMaximizada((anterior) => !anterior);
  }, []);

  const estiloJanela = maximizada
    ? {
        left: MARGEM_DA_BORDA,
        top: MARGEM_DA_BORDA,
        width: `calc(100vw - ${MARGEM_DA_BORDA * 2}px)`,
        height: `calc(100vh - ${MARGEM_DA_BORDA * 2}px)`,
      }
    : {
        left: geometria.x,
        top: geometria.y,
        width: geometria.largura,
        height: geometria.altura,
      };

  return {
    estiloJanela,
    maximizada,
    interagindo,
    alternarMaximizar,
    iniciarArrasteDaBarra,
    iniciarRedimensionamento,
  };
}
