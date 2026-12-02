// Resolve hover, seleção e abertura das estrelas e do buraco negro central (Home) sobre o canvas 3D.

import { Raycaster, Vector2, Vector3, type Camera } from "three";
import { RAIO_CLIQUE_BURACO_NEGRO, RAIO_ESFERA_OCLUSORA } from "./buracoNegro3D";
import type { Estrelas3D } from "./estrelas3D";

export type AlvoDoUniverso = { tipo: "estrela"; indice: number } | { tipo: "buraco-negro" };

export interface OuvintesDoUniverso {
  aoPassarSobreAlvo: (alvo: AlvoDoUniverso | null, x: number, y: number) => void;
  aoSelecionarEstrela: (indice: number | null) => void;
  aoAbrirEstrela: (indice: number) => void;
  aoAbrirHome: () => void;
}

interface OpcoesDoPonteiroDoUniverso {
  tela: HTMLCanvasElement;
  camera: Camera;
  estrelas: Estrelas3D;
  estaNavegando: () => boolean;
  ouvintes: OuvintesDoUniverso;
}

const TOLERANCIA_DE_CLIQUE_PX = 6;
const CENTRO_DO_UNIVERSO = new Vector3(0, 0, 0);

/** Conecta os gestos do canvas às estrelas e ao buraco negro Home e devolve a remoção dos eventos. */
export function escutarPonteiroDoUniverso({
  tela, camera, estrelas, estaNavegando, ouvintes,
}: OpcoesDoPonteiroDoUniverso): () => void {
  const raio = new Raycaster();
  raio.params.Points.threshold = 3.2;
  const pontoTela = new Vector2();
  const vetorCentro = new Vector3();
  let pontoInicialClique: { id: number; x: number; y: number } | null = null;

  /** Encontra a estrela visível ou o buraco negro atingido nas coordenadas atuais da câmera. */
  function alvoSobPonteiro(evento: MouseEvent, retangulo: DOMRect): AlvoDoUniverso | null {
    pontoTela.set(
      ((evento.clientX - retangulo.left) / retangulo.width) * 2 - 1,
      -((evento.clientY - retangulo.top) / retangulo.height) * 2 + 1,
    );
    camera.updateMatrixWorld();
    raio.setFromCamera(pontoTela, camera);

    const distanciaAoCentro = vetorCentro.copy(CENTRO_DO_UNIVERSO).sub(camera.position).dot(raio.ray.direction);
    const distanciaQuadradaAoRaio = raio.ray.distanceSqToPoint(CENTRO_DO_UNIVERSO);
    const passaNaSombraDoBuracoNegro =
      distanciaAoCentro > 0 && distanciaQuadradaAoRaio <= RAIO_ESFERA_OCLUSORA * RAIO_ESFERA_OCLUSORA;

    for (const acertoEstrela of raio.intersectObject(estrelas.pontosDasEstrelas)) {
      const indice = acertoEstrela.index;
      if (indice === undefined) continue;
      // Estrelas atrás do horizonte de eventos ficam ocultas pela esfera oclusora.
      if (passaNaSombraDoBuracoNegro && acertoEstrela.distance > distanciaAoCentro) continue;
      return { tipo: "estrela", indice };
    }

    if (distanciaAoCentro > 0 && distanciaQuadradaAoRaio <= RAIO_CLIQUE_BURACO_NEGRO * RAIO_CLIQUE_BURACO_NEGRO) {
      return { tipo: "buraco-negro" };
    }
    return null;
  }

  /** Invalida o clique assim que o ponteiro ultrapassa a tolerância do arraste de câmera. */
  function cancelarCliqueSeDeslocado(evento: PointerEvent) {
    if (!pontoInicialClique || pontoInicialClique.id !== evento.pointerId) return;
    const distancia = Math.hypot(evento.clientX - pontoInicialClique.x, evento.clientY - pontoInicialClique.y);
    if (distancia > TOLERANCIA_DE_CLIQUE_PX) pontoInicialClique = null;
  }

  /** Expõe o alvo sob o ponteiro enquanto o usuário percorre a cena. */
  function aoMoverPonteiroDoUniverso(evento: PointerEvent) {
    cancelarCliqueSeDeslocado(evento);
    const retangulo = tela.getBoundingClientRect();
    const alvo = estaNavegando() ? null : alvoSobPonteiro(evento, retangulo);
    tela.style.cursor = alvo === null ? "grab" : "pointer";
    ouvintes.aoPassarSobreAlvo(alvo, evento.clientX - retangulo.left, evento.clientY - retangulo.top);
  }

  /** Limpa o hover para permitir que a órbita recomece após a saída do canvas. */
  function aoSairDoUniverso() {
    ouvintes.aoPassarSobreAlvo(null, 0, 0);
  }

  /** Guarda a origem do gesto de um ponteiro e descarta combinações de pinça. */
  function aoPressionarNoUniverso(evento: PointerEvent) {
    if (!evento.isPrimary) pontoInicialClique = null;
    else if (evento.button === 0) pontoInicialClique = { id: evento.pointerId, x: evento.clientX, y: evento.clientY };
  }

  /** Abre Home ao clicar no buraco negro ou seleciona a estrela atingida no clique simples. */
  function aoSoltarNoUniverso(evento: PointerEvent) {
    cancelarCliqueSeDeslocado(evento);
    if (!pontoInicialClique || pontoInicialClique.id !== evento.pointerId || evento.button !== 0) return;
    pontoInicialClique = null;
    const alvo = alvoSobPonteiro(evento, tela.getBoundingClientRect());
    if (alvo?.tipo === "buraco-negro") {
      ouvintes.aoAbrirHome();
    } else {
      ouvintes.aoSelecionarEstrela(alvo?.tipo === "estrela" ? alvo.indice : null);
    }
  }

  /** Limpa o gesto interrompido pelo navegador ou pelo sistema. */
  function aoCancelarPonteiroDoUniverso() {
    pontoInicialClique = null;
    aoSairDoUniverso();
  }

  /** Abre a nota correspondente à estrela atingida no duplo clique. */
  function aoDuploCliqueNoUniverso(evento: MouseEvent) {
    const alvo = alvoSobPonteiro(evento, tela.getBoundingClientRect());
    if (alvo?.tipo === "estrela") ouvintes.aoAbrirEstrela(alvo.indice);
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
