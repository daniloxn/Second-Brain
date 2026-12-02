// Gerencia enquadramento, navegação manual e foco da câmera do universo.

import { PerspectiveCamera, Vector3 } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export interface VistaDoUniverso {
  posicao: [number, number, number];
  alvo: [number, number, number];
}

const POSICAO_INICIAL_CAMERA = new Vector3(0, 65, 174);

/** Abre o enquadramento vertical em janelas estreitas para preservar a visão lateral. */
function campoDeVisaoDoUniverso(aspecto: number): number {
  return 52 + 14 * Math.max(0, Math.min(1, (1.2 - aspecto) / 0.7));
}

/** Monta a câmera controlada pelo usuário e as transições de foco e de retorno ao núcleo. */
export function criarCameraDoUniverso(
  tela: HTMLCanvasElement,
  aspecto: number,
  raioDaGalaxia: number,
  vistaInicial?: VistaDoUniverso | null,
) {
  const camera = new PerspectiveCamera(campoDeVisaoDoUniverso(aspecto), aspecto, 0.5, 2200);
  camera.position.copy(POSICAO_INICIAL_CAMERA);
  if (vistaInicial) camera.position.set(...vistaInicial.posicao);

  const controles = new OrbitControls(camera, tela);
  controles.enableDamping = true;
  controles.dampingFactor = 0.055;
  controles.rotateSpeed = 0.72;
  controles.zoomSpeed = 0.95;
  controles.panSpeed = 0.75;
  controles.screenSpacePanning = true;
  controles.minPolarAngle = 0.04;
  controles.maxPolarAngle = Math.PI - 0.04;
  controles.minDistance = 12;
  controles.maxDistance = Math.max(raioDaGalaxia * 3.8, 420);
  if (vistaInicial) controles.target.set(...vistaInicial.alvo);
  controles.update();

  let destinoDaVista: { alvo: Vector3; posicao: Vector3 } | null = null;
  let navegando = false;

  controles.addEventListener("start", () => {
    navegando = true;
    destinoDaVista = null;
  });
  controles.addEventListener("end", () => {
    navegando = false;
  });

  return {
    camera,
    /** Indica gestos em andamento para suspender hover durante o arraste. */
    estaNavegando: () => navegando,
    /** Mantém a constelação parada enquanto a câmera se aproxima do destino. */
    estaEmTransicao: () => destinoDaVista !== null,
    /** Ajusta a projeção para o tamanho atual do contêiner. */
    redimensionar(novoAspecto: number) {
      camera.aspect = novoAspecto;
      camera.fov = campoDeVisaoDoUniverso(novoAspecto);
      camera.updateProjectionMatrix();
    },
    /** Aproxima ou afasta a câmera mantendo o alvo atual. */
    mudarDistancia(fator: number) {
      destinoDaVista = null;
      const deslocamento = camera.position.clone().sub(controles.target);
      const novaDistancia = Math.min(Math.max(deslocamento.length() * fator, controles.minDistance), controles.maxDistance);
      camera.position.copy(controles.target).add(deslocamento.setLength(novaDistancia));
    },
    /** Restaura o enquadramento inicial centrado no buraco negro. */
    reiniciarVista() {
      destinoDaVista = { alvo: new Vector3(), posicao: POSICAO_INICIAL_CAMERA };
    },
    /** Enquadra uma estrela a partir da sua posição atual no mundo. */
    focarPosicao(alvo: Vector3) {
      const direcao = alvo.lengthSq() > 0.01 ? alvo.clone().normalize() : new Vector3(0, 0.3, 1).normalize();
      const posicao = alvo.clone().addScaledVector(direcao, 38).add(new Vector3(0, 14, 0));
      destinoDaVista = { alvo, posicao };
    },
    /** Avança os controles e termina a transição quando a diferença fica imperceptível. */
    atualizar(delta: number) {
      if (destinoDaVista) {
        const { alvo, posicao } = destinoDaVista;
        const suavizacao = 1 - Math.exp(-delta * 5.2);
        controles.target.lerp(alvo, suavizacao);
        camera.position.lerp(posicao, suavizacao);
        if (controles.target.distanceTo(alvo) < 0.15 && camera.position.distanceTo(posicao) < 0.25) {
          controles.target.copy(alvo);
          camera.position.copy(posicao);
          destinoDaVista = null;
        }
      }
      controles.update(delta);
    },
    /** Guarda posição e alvo para reconstruir a cena durante alterações no cofre. */
    obterVista(): VistaDoUniverso {
      return { posicao: camera.position.toArray(), alvo: controles.target.toArray() };
    },
    /** Remove os ouvintes de navegação do canvas. */
    destruir() {
      controles.dispose();
    },
  };
}
