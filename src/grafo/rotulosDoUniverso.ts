// Rótulos 2D projetados a partir das coordenadas 3D sobre planetas, supernovas e estrelas próximas.
// Só atualiza posições enquanto a tecla de exibição estiver pressionada, sem interceptar cliques.

import { Vector3, type Camera, type Matrix4 } from "three";
import { calcularLimiarDeHub, classificarCorpoCeleste, type FormaCeleste } from "./aparenciaDoUniverso";
import type { GrafoDoCofre } from "./contratoGrafo";

export interface RotulosDoUniverso {
  definirVisivel: (visivel: boolean) => void;
  atualizar: (camera: Camera, transformacaoDasConstelacoes: Matrix4, largura: number, altura: number) => void;
  destruir: () => void;
}

interface CandidatoDeRotulo {
  indice: number;
  elemento: HTMLSpanElement;
  posicaoAcima: Vector3;
  prioridade: number;
}

const MAXIMO_DE_ROTULOS_VISIVEIS = 42;

/** Calcula deslocamento vertical para o título flutuar acima do planeta, supernova ou estrela. */
function alturaAcimaDoCorpo(conexoes: number, forma: FormaCeleste): number {
  if (forma === "planeta") return 1.05 + Math.min(conexoes, 32) * 0.13 + 1.5;
  if (forma === "supernova") return 1.65 + Math.min(conexoes, 32) * 0.16 + 1.5;
  return 1.3 + Math.sqrt(conexoes) * 0.25;
}

/** Gerencia o contêiner de títulos flutuantes projetados acima dos corpos celestes. */
export function criarRotulosDoUniverso(recipiente: HTMLElement, grafo: GrafoDoCofre): RotulosDoUniverso {
  const camada = document.createElement("div");
  camada.className = "universo-rotulos";
  camada.setAttribute("aria-hidden", "true");
  recipiente.appendChild(camada);

  const limiarHub = calcularLimiarDeHub(grafo.nos);
  const candidatos: CandidatoDeRotulo[] = grafo.nos.map((no, indice) => {
    const forma = classificarCorpoCeleste(no, limiarHub);
    const elemento = document.createElement("span");
    elemento.className = `universo-rotulo universo-rotulo-${forma}`;
    elemento.textContent = no.nome;
    camada.appendChild(elemento);

    const deslocamentoY = alturaAcimaDoCorpo(no.conexoes, forma);
    // Planetas e supernovas têm prioridade máxima para nunca serem ocultados por estrelas comuns.
    const bonusForma = forma === "estrela" ? 0 : 1000;
    return {
      indice,
      elemento,
      posicaoAcima: new Vector3(no.posicao[0], no.posicao[1] + deslocamentoY, no.posicao[2]),
      prioridade: bonusForma + no.conexoes,
    };
  });

  candidatos.sort((a, b) => b.prioridade - a.prioridade);

  const projetado = new Vector3();
  const ocupados: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  let visivel = false;

  return {
    definirVisivel(proximoVisivel) {
      visivel = proximoVisivel;
      camada.classList.toggle("universo-rotulos-visiveis", visivel);
      if (!visivel) {
        for (const item of candidatos) item.elemento.style.opacity = "0";
      }
    },
    atualizar(camera, transformacaoDasConstelacoes, largura, altura) {
      if (!visivel) return;
      ocupados.length = 0;
      let exibidos = 0;

      for (const item of candidatos) {
        if (exibidos >= MAXIMO_DE_ROTULOS_VISIVEIS) {
          item.elemento.style.opacity = "0";
          continue;
        }
        projetado.copy(item.posicaoAcima).applyMatrix4(transformacaoDasConstelacoes).project(camera);
        if (projetado.z < -1 || projetado.z > 1) {
          item.elemento.style.opacity = "0";
          continue;
        }
        const x = (projetado.x * 0.5 + 0.5) * largura;
        const y = (-projetado.y * 0.5 + 0.5) * altura;
        if (x < -40 || x > largura + 40 || y < -20 || y > altura + 20) {
          item.elemento.style.opacity = "0";
          continue;
        }

        // Caixa aproximada para evitar sobreposição ilegível entre rótulos próximos.
        const larguraEstimada = Math.min(item.elemento.textContent?.length ?? 8, 26) * 6.5 + 16;
        const caixa = { x1: x - larguraEstimada / 2, y1: y - 22, x2: x + larguraEstimada / 2, y2: y };
        const colide = ocupados.some(
          (outro) => !(caixa.x2 < outro.x1 || caixa.x1 > outro.x2 || caixa.y2 < outro.y1 || caixa.y1 > outro.y2),
        );
        if (colide) {
          item.elemento.style.opacity = "0";
          continue;
        }

        ocupados.push(caixa);
        item.elemento.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        item.elemento.style.opacity = "1";
        exibidos++;
      }
    },
    destruir() {
      camada.remove();
    },
  };
}
