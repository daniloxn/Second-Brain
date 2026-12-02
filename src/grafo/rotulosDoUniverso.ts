// Rótulos 2D projetados a partir das coordenadas 3D sobre o buraco negro (Home) e estrelas.
// Só atualiza posições enquanto a tecla de exibição estiver pressionada, sem interceptar cliques.

import { Vector3, type Camera, type Matrix4 } from "three";
import type { GrafoDoCofre } from "./contratoGrafo";

export interface RotulosDoUniverso {
  definirVisivel: (visivel: boolean) => void;
  atualizar: (camera: Camera, transformacaoDasConstelacoes: Matrix4, largura: number, altura: number) => void;
  destruir: () => void;
}

interface CandidatoDeRotulo {
  elemento: HTMLSpanElement;
  posicaoAcima: Vector3;
  prioridade: number;
  rotacionaComConstelacao: boolean;
}

const MAXIMO_DE_ROTULOS_VISIVEIS = 42;

/** Calcula deslocamento vertical para o título flutuar acima da estrela conforme seu tamanho. */
function alturaAcimaDaEstrela(conexoes: number): number {
  return 1.3 + Math.pow(conexoes, 0.6) * 0.45;
}

/** Gerencia o contêiner de títulos flutuantes projetados acima do centro Home e das estrelas. */
export function criarRotulosDoUniverso(recipiente: HTMLElement, grafo: GrafoDoCofre): RotulosDoUniverso {
  const camada = document.createElement("div");
  camada.className = "universo-rotulos";
  camada.setAttribute("aria-hidden", "true");
  recipiente.appendChild(camada);

  const elementoHome = document.createElement("span");
  elementoHome.className = "universo-rotulo universo-rotulo-home";
  elementoHome.textContent = "Home · Notas e arquivos";
  camada.appendChild(elementoHome);

  const candidatos: CandidatoDeRotulo[] = [
    {
      elemento: elementoHome,
      posicaoAcima: new Vector3(0, 9.5, 0),
      prioridade: Number.MAX_SAFE_INTEGER,
      rotacionaComConstelacao: false,
    },
    ...grafo.nos.map((no) => {
      const elemento = document.createElement("span");
      elemento.className = "universo-rotulo";
      elemento.textContent = no.nome;
      camada.appendChild(elemento);

      return {
        elemento,
        posicaoAcima: new Vector3(no.posicao[0], no.posicao[1] + alturaAcimaDaEstrela(no.conexoes), no.posicao[2]),
        prioridade: no.conexoes,
        rotacionaComConstelacao: true,
      };
    }),
  ];

  candidatos.sort((a, b) => b.prioridade - a.prioridade);

  const projetado = new Vector3();
  const ocupados: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  let visivel = false;

  return {
    definirVisivel(proximoVisivel) {
      visivel = proximoVisivel;
      camada.classList.toggle("universo-rotulos-visiveis", visivel);
      if (!visivel) {
        for (const candidato of candidatos) candidato.elemento.style.opacity = "0";
      }
    },
    atualizar(camera, transformacaoDasConstelacoes, largura, altura) {
      if (!visivel) return;
      ocupados.length = 0;
      let exibidos = 0;

      for (const candidato of candidatos) {
        if (exibidos >= MAXIMO_DE_ROTULOS_VISIVEIS) {
          candidato.elemento.style.opacity = "0";
          continue;
        }
        projetado.copy(candidato.posicaoAcima);
        if (candidato.rotacionaComConstelacao) {
          projetado.applyMatrix4(transformacaoDasConstelacoes);
        }
        projetado.project(camera);
        if (projetado.z < -1 || projetado.z > 1) {
          candidato.elemento.style.opacity = "0";
          continue;
        }
        const x = (projetado.x * 0.5 + 0.5) * largura;
        const y = (-projetado.y * 0.5 + 0.5) * altura;
        if (x < -40 || x > largura + 40 || y < -20 || y > altura + 20) {
          candidato.elemento.style.opacity = "0";
          continue;
        }

        // Caixa aproximada para evitar sobreposição ilegível entre rótulos próximos.
        const larguraEstimada = Math.min(candidato.elemento.textContent?.length ?? 8, 26) * 6.5 + 16;
        const caixa = { x1: x - larguraEstimada / 2, y1: y - 22, x2: x + larguraEstimada / 2, y2: y };
        const colide = ocupados.some(
          (outro) => !(caixa.x2 < outro.x1 || caixa.x1 > outro.x2 || caixa.y2 < outro.y1 || caixa.y1 > outro.y2),
        );
        if (colide) {
          candidato.elemento.style.opacity = "0";
          continue;
        }

        ocupados.push(caixa);
        candidato.elemento.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        candidato.elemento.style.opacity = "1";
        exibidos++;
      }
    },
    destruir() {
      camada.remove();
    },
  };
}
