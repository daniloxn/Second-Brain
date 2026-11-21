// Coordena os quadros, o olhar e o repouso, sem desenhar as formas do mascote.
import { prepararDesenhoDoMascote } from "./pinturaDoMascote";

interface OpcoesDoMascote {
  compacto?: boolean;
  mostrarBracos?: boolean;
  acompanharGeometria?: boolean;
  repousoAposMs?: number;
  aoConcluirRepouso?: () => void;
  acompanharCursor?: (atualizarOlhar: (cursorX: number, cursorY: number) => void) => () => void;
}

// A prévia usa as coordenadas locais de ponteiro oferecidas pelo navegador.
function acompanharCursorNaPagina(atualizarOlhar: (cursorX: number, cursorY: number) => void) {
  const moverOlhar = (evento: PointerEvent) => atualizarOlhar(evento.clientX, evento.clientY);
  window.addEventListener("pointermove", moverOlhar);
  return () => window.removeEventListener("pointermove", moverOlhar);
}

// Anima o canvas enquanto está montado e retorna a limpeza para a interface.
export function iniciarMascote(tela: HTMLCanvasElement, { compacto = false, mostrarBracos = false, acompanharGeometria = false, repousoAposMs, aoConcluirRepouso, acompanharCursor = acompanharCursorNaPagina }: OpcoesDoMascote = {}): (() => void) | undefined {
  const pincel = tela.getContext("2d");
  if (!pincel) return;
  const desenharMascote = prepararDesenhoDoMascote(tela, pincel, compacto, mostrarBracos);
  const movimentoReduzido = matchMedia("(prefers-reduced-motion: reduce)");
  let quadroDoMascote = 0;
  let inicioDoMascote = performance.now();
  let ultimoQuadroDoMascote = inicioDoMascote;
  let ultimaInteracaoComMascote = inicioDoMascote;
  let progressoDoRepouso = 0;
  let repousoNotificado = false;
  const superficieDaIlha = acompanharGeometria ? tela.closest(".ilha") : null;
  const faixaDaIlha = superficieDaIlha?.querySelector<HTMLButtonElement>(".ilha-pilula");
  const areaDoMascote = faixaDaIlha ?? (compacto ? (tela.parentElement ?? tela) : tela);
  const olharDoMascote = { x: 0, y: 0 };
  const alvoDoOlhar = { x: 0, y: 0 };
  let pararDeAcompanharCursor: (() => void) | undefined;

  // Limita o deslocamento do rosto mesmo com o cursor no outro lado da tela.
  function mirarNoCursor(cursorX: number, cursorY: number) {
    const limitesDaTela = tela.getBoundingClientRect();
    const centroDoRostoX = limitesDaTela.left + limitesDaTela.width * 0.505;
    const centroDoRostoY = limitesDaTela.top + limitesDaTela.height * (compacto ? 0.365 : 0.443);
    const distanciaX = cursorX - centroDoRostoX;
    const distanciaY = cursorY - centroDoRostoY;
    const alcanceDoOlhar = Math.max(52, limitesDaTela.width * 0.28, Math.hypot(distanciaX, distanciaY));
    alvoDoOlhar.x = distanciaX / alcanceDoOlhar;
    alvoDoOlhar.y = distanciaY / alcanceDoOlhar;
  }

  // Usa tempo decorrido para preservar a duração da piscada em qualquer tela.
  function animarMascote(instante: number) {
    const intervaloDoQuadro = Math.max(0, instante - ultimoQuadroDoMascote);
    const passoDoOlhar = 1 - Math.exp(-intervaloDoQuadro / 95);
    ultimoQuadroDoMascote = instante;
    olharDoMascote.x += (alvoDoOlhar.x - olharDoMascote.x) * passoDoOlhar;
    olharDoMascote.y += (alvoDoOlhar.y - olharDoMascote.y) * passoDoOlhar;
    let emRepouso = false;
    if (repousoAposMs !== undefined) {
      if (faixaDaIlha?.inert || areaDoMascote.matches(":hover") || (document.hasFocus() && areaDoMascote.matches(":focus-within"))) {
        ultimaInteracaoComMascote = instante;
      }
      emRepouso = instante - ultimaInteracaoComMascote >= repousoAposMs;
      const passoDoRepouso = movimentoReduzido.matches ? 1 : Math.min(intervaloDoQuadro, 40) / (emRepouso ? 680 : 300);
      progressoDoRepouso = Math.max(0, Math.min(1, progressoDoRepouso + (emRepouso ? passoDoRepouso : -passoDoRepouso)));
    }
    const conversaOcultaMascote = superficieDaIlha?.classList.contains("ilha-conversa-aberta");
    if (superficieDaIlha) {
      const larguraDaIlha = superficieDaIlha.getBoundingClientRect().width;
      progressoDoRepouso = Math.max(0, Math.min(1, (248 - larguraDaIlha) / (248 - 56)));
      tela.style.translate = `${89 * progressoDoRepouso}px ${-5 * progressoDoRepouso}px`;
      if (progressoDoRepouso === 1 || conversaOcultaMascote) {
        pararDeAcompanharCursor?.();
        pararDeAcompanharCursor = undefined;
      } else if (!movimentoReduzido.matches) {
        pararDeAcompanharCursor ??= acompanharCursor(mirarNoCursor);
      }
    }
    const repousoSuave = progressoDoRepouso ** 2 * (3 - 2 * progressoDoRepouso);
    if (superficieDaIlha || !movimentoReduzido.matches) desenharMascote(
      movimentoReduzido.matches ? 0 : Math.max(0, instante - inicioDoMascote) / 1000,
      olharDoMascote, repousoSuave,
    );
    if ((superficieDaIlha ? emRepouso : progressoDoRepouso === 1) && !repousoNotificado) {
      repousoNotificado = true;
      aoConcluirRepouso?.();
    } else if (superficieDaIlha ? !emRepouso : progressoDoRepouso === 0) {
      repousoNotificado = false;
    }
    quadroDoMascote = requestAnimationFrame(animarMascote);
  }

  // Redesenha a pose estática quando o sistema pede movimento reduzido.
  function atualizarMovimentoDoMascote() {
    cancelAnimationFrame(quadroDoMascote);
    pararDeAcompanharCursor?.();
    pararDeAcompanharCursor = undefined;
    olharDoMascote.x = alvoDoOlhar.x = 0;
    olharDoMascote.y = alvoDoOlhar.y = 0;
    progressoDoRepouso = 0;
    repousoNotificado = false;
    desenharMascote(0, olharDoMascote, 0);
    if (superficieDaIlha || !movimentoReduzido.matches || aoConcluirRepouso) {
      inicioDoMascote = performance.now();
      ultimoQuadroDoMascote = inicioDoMascote;
      ultimaInteracaoComMascote = inicioDoMascote;
      if (!movimentoReduzido.matches) pararDeAcompanharCursor = acompanharCursor(mirarNoCursor);
      quadroDoMascote = requestAnimationFrame(animarMascote);
    }
  }

  movimentoReduzido.addEventListener("change", atualizarMovimentoDoMascote);
  atualizarMovimentoDoMascote();

  return () => {
    cancelAnimationFrame(quadroDoMascote);
    pararDeAcompanharCursor?.();
    movimentoReduzido.removeEventListener("change", atualizarMovimentoDoMascote);
  };
}
