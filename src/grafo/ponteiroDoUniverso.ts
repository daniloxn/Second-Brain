// Resolve hover, seleção e abertura das estrelas usando o ponteiro sobre o canvas 3D.

import { Raycaster, Vector2, type Camera } from "three";
import type { CorposCelestes3D } from "./corposCelestes3D";
import type { Estrelas3D } from "./estrelas3D";

export interface OuvintesDoUniverso {
  aoPassarSobreEstrela: (indice: number | null, x: number, y: number) => void;
  aoSelecionarEstrela: (indice: number | null) => void;
  aoAbrirEstrela: (indice: number) => void;
}

interface OpcoesDoPonteiroDoUniverso {
  tela: HTMLCanvasElement;
  camera: Camera;
  estrelas: Estrelas3D;
  corposCelestes: CorposCelestes3D;
  estaNavegando: () => boolean;
  ouvintes: OuvintesDoUniverso;
}

const TOLERANCIA_DE_CLIQUE_PX = 6;

/** Conecta os gestos do canvas à estrela visível e devolve a remoção dos eventos. */
export function escutarPonteiroDoUniverso({
  tela, camera, estrelas, corposCelestes, estaNavegando, ouvintes,
}: OpcoesDoPonteiroDoUniverso): () => void {
  const raio = new Raycaster();
  raio.params.Points.threshold = 3.2;
  const pontoTela = new Vector2();
  let pontoInicialClique: { id: number; x: number; y: number } | null = null;

  /** Encontra a nota atingida nas coordenadas atuais da câmera e da constelação. */
  function estrelaSobPonteiro(evento: MouseEvent, retangulo: DOMRect): number | null {
    pontoTela.set(
      ((evento.clientX - retangulo.left) / retangulo.width) * 2 - 1,
      -((evento.clientY - retangulo.top) / retangulo.height) * 2 + 1,
    );
    camera.updateMatrixWorld();
    raio.setFromCamera(pontoTela, camera);
    const acertosCorpos = raio.intersectObjects(corposCelestes.objetosRaycast, false);
    const acertoCorpo = acertosCorpos[0]?.object.userData.indiceDaNota;
    if (typeof acertoCorpo === "number") return acertoCorpo;

    const tamanhosDasEstrelas = estrelas.pontosDasEstrelas.geometry.getAttribute("tamanho");
    for (const acertoEstrela of raio.intersectObject(estrelas.pontosDasEstrelas)) {
      const indice = acertoEstrela.index;
      // Mini planetas têm uma malha própria. Os pontos invisíveis da mesma nota ficam fora da seleção.
      if (indice !== undefined && tamanhosDasEstrelas.getX(indice) > 0.01) return indice;
    }
    return null;
  }

  /** Invalida a seleção assim que o ponteiro ultrapassa a tolerância do arraste. */
  function cancelarCliqueSeDeslocado(evento: PointerEvent) {
    if (!pontoInicialClique || pontoInicialClique.id !== evento.pointerId) return;
    const distancia = Math.hypot(evento.clientX - pontoInicialClique.x, evento.clientY - pontoInicialClique.y);
    if (distancia > TOLERANCIA_DE_CLIQUE_PX) pontoInicialClique = null;
  }

  /** Expõe a estrela sob o ponteiro enquanto o usuário percorre a cena. */
  function aoMoverPonteiroDoUniverso(evento: PointerEvent) {
    cancelarCliqueSeDeslocado(evento);
    const retangulo = tela.getBoundingClientRect();
    const indice = estaNavegando() ? null : estrelaSobPonteiro(evento, retangulo);
    tela.style.cursor = indice === null ? "grab" : "pointer";
    ouvintes.aoPassarSobreEstrela(indice, evento.clientX - retangulo.left, evento.clientY - retangulo.top);
  }

  /** Limpa o hover para permitir que a órbita recomece após a saída do canvas. */
  function aoSairDoUniverso() {
    ouvintes.aoPassarSobreEstrela(null, 0, 0);
  }

  /** Guarda a origem do gesto de um ponteiro e descarta combinações de pinça. */
  function aoPressionarNoUniverso(evento: PointerEvent) {
    if (!evento.isPrimary) pontoInicialClique = null;
    else if (evento.button === 0) pontoInicialClique = { id: evento.pointerId, x: evento.clientX, y: evento.clientY };
  }

  /** Seleciona a estrela apenas quando o gesto termina como clique. */
  function aoSoltarNoUniverso(evento: PointerEvent) {
    cancelarCliqueSeDeslocado(evento);
    if (!pontoInicialClique || pontoInicialClique.id !== evento.pointerId || evento.button !== 0) return;
    pontoInicialClique = null;
    ouvintes.aoSelecionarEstrela(estrelaSobPonteiro(evento, tela.getBoundingClientRect()));
  }

  /** Limpa o gesto interrompido pelo navegador ou pelo sistema. */
  function aoCancelarPonteiroDoUniverso() {
    pontoInicialClique = null;
    aoSairDoUniverso();
  }

  /** Abre a nota correspondente à estrela atingida no duplo clique. */
  function aoDuploCliqueNoUniverso(evento: MouseEvent) {
    const indice = estrelaSobPonteiro(evento, tela.getBoundingClientRect());
    if (indice !== null) ouvintes.aoAbrirEstrela(indice);
  }

  tela.addEventListener("pointermove", aoMoverPonteiroDoUniverso);
  tela.addEventListener("pointerleave", aoSairDoUniverso);
  tela.addEventListener("pointerdown", aoPressionarNoUniverso);
  tela.addEventListener("pointerup", aoSoltarNoUniverso);
  tela.addEventListener("pointercancel", aoCancelarPonteiroDoUniverso);
  tela.addEventListener("dblclick", aoDuploCliqueNoUniverso);

  return () => {
    tela.removeEventListener("pointermove", aoMoverPonteiroDoUniverso);
    tela.removeEventListener("pointerleave", aoSairDoUniverso);
    tela.removeEventListener("pointerdown", aoPressionarNoUniverso);
    tela.removeEventListener("pointerup", aoSoltarNoUniverso);
    tela.removeEventListener("pointercancel", aoCancelarPonteiroDoUniverso);
    tela.removeEventListener("dblclick", aoDuploCliqueNoUniverso);
  };
}
