// Sincroniza o recorte nativo com a forma pintada da ilha no Windows.
import { isTauri } from "@tauri-apps/api/core";
import { recortarQuadroDaIlha } from "./chamadasIlha";

export const usaRecorteNativoDaIlha = () => isTauri() && navigator.userAgent.includes("Windows");

// Agrupa medidas por quadro e aguarda o Tauri antes de enviar a mais recente.
export function acompanharRecorteDaIlha(superficie: HTMLElement, aoFalhar: (erro: string) => void) {
  let vigente = true;
  let pendente = false;
  let enviando = false;
  let quadro = 0;
  let ultimaMedida = "";

  function agendarRecorte() {
    if (!vigente) return;
    pendente = true;
    if (!enviando && !quadro) quadro = requestAnimationFrame(aplicarRecorte);
  }

  async function aplicarRecorte() {
    quadro = 0;
    pendente = false;
    const { width, height } = superficie.getBoundingClientRect();
    const raio = parseFloat(getComputedStyle(superficie).borderBottomLeftRadius);
    const medida = `${width}:${height}:${raio}:${window.devicePixelRatio}`;
    if (medida === ultimaMedida || width <= 0 || height <= 0) return;
    enviando = true;
    try {
      await recortarQuadroDaIlha(width, height, raio);
      ultimaMedida = medida;
    } catch (erro) {
      if (vigente) aoFalhar(String(erro));
    } finally {
      enviando = false;
      if (pendente) agendarRecorte();
    }
  }

  // O observador cobre mudanças de tamanho e o evento também fecha ajustes só de raio.
  function aoTerminarTransicao(evento: TransitionEvent) {
    if (evento.target === superficie) agendarRecorte();
  }

  const observador = new ResizeObserver(agendarRecorte);
  observador.observe(superficie);
  superficie.addEventListener("transitionend", aoTerminarTransicao);
  window.addEventListener("resize", agendarRecorte);
  return () => {
    vigente = false;
    cancelAnimationFrame(quadro);
    observador.disconnect();
    superficie.removeEventListener("transitionend", aoTerminarTransicao);
    window.removeEventListener("resize", agendarRecorte);
  };
}
