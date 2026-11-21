// Pinta o corpo, o rosto e a órbita do mascote, sem controlar a interação.
import { pintarEstrelaDoMascote } from "./estrelaDoMascote";

interface DirecaoDoOlhar { x: number; y: number }
const voltaCompleta = 2 * Math.PI;

// Prepara a ilustração e a escala para a superfície que vai recebê-la.
export function prepararDesenhoDoMascote(tela: HTMLCanvasElement, pincel: CanvasRenderingContext2D, compacto: boolean, mostrarBracos: boolean) {
  // Modela o volume com luz vinda da esquerda, no espaço local de cada forma.
  function pintarVolume(centroX: number, centroY: number, largura: number, altura: number, inclinacao: number, tons: string[], contorno?: string) {
    pincel.save();
    pincel.translate(centroX, centroY);
    pincel.rotate(inclinacao);
    pincel.scale(largura, altura);
    const luzDoVolume = pincel.createRadialGradient(-0.4, -0.56, 0.03, -0.14, -0.18, 1.16);
    tons.forEach((tom, faixa) => luzDoVolume.addColorStop(faixa / (tons.length - 1), tom));
    pincel.fillStyle = luzDoVolume;
    pincel.beginPath();
    pincel.arc(0, 0, 1, 0, voltaCompleta);
    pincel.fill();
    if (contorno) {
      pincel.strokeStyle = contorno;
      pincel.lineWidth = compacto ? 0.035 : 0.018;
      pincel.stroke();
    }
    pincel.restore();
  }
  // A cauda do reflexo se dissolve na superfície da órbita enquanto a ponta avança.
  function pintarReflexoOrbital(anguloDaPonta: number, raioX: number, raioY: number, intensidade: number) {
    pincel.save();
    const opacidadeDoAstro = pincel.globalAlpha;
    const anguloDaCauda = anguloDaPonta - 0.85;
    const anguloDoFim = anguloDaPonta + 0.14;
    const luzOrbital = pincel.createLinearGradient(
      raioX * Math.cos(anguloDaCauda), raioY * Math.sin(anguloDaCauda),
      raioX * Math.cos(anguloDoFim), raioY * Math.sin(anguloDoFim),
    );
    luzOrbital.addColorStop(0, "#ffffff00");
    luzOrbital.addColorStop(0.42, "#ffffff38");
    luzOrbital.addColorStop(0.82, "#ffffff");
    luzOrbital.addColorStop(1, "#ffffff00");
    pincel.beginPath();
    pincel.ellipse(0, 0, raioX, raioY, 0, anguloDaCauda, anguloDoFim);
    pincel.strokeStyle = luzOrbital;
    pincel.globalAlpha = opacidadeDoAstro * intensidade * 0.55;
    pincel.lineWidth = 14;
    pincel.stroke();
    pincel.globalAlpha = opacidadeDoAstro * intensidade;
    pincel.lineWidth = 5;
    pincel.stroke();
    pincel.restore();
  }

  // As duas metades compartilham a mesma órbita, inclusive quando a luz cruza a junção.
  function pintarArcoOrbital(frente: boolean, tempo: number) {
    const inicioDoArco = frente ? 0 : Math.PI;
    const fimDoArco = inicioDoArco + Math.PI;
    pincel.save();
    pincel.translate(300, 224);
    pincel.rotate(-0.29);
    const metalDoAnel = pincel.createLinearGradient(-205, 0, 205, 30);
    metalDoAnel.addColorStop(0, frente ? "#77777c" : "#303033");
    metalDoAnel.addColorStop(0.36, frente ? "#dedee2" : "#626267");
    metalDoAnel.addColorStop(0.75, frente ? "#a5a5aa" : "#99999e");
    metalDoAnel.addColorStop(1, "#55555a");
    pincel.beginPath();
    pincel.ellipse(0, 0, 211, 60, 0, inicioDoArco, fimDoArco);
    pincel.ellipse(0, 0, 156, 37, 0, fimDoArco, inicioDoArco, true);
    pincel.closePath();
    pincel.fillStyle = metalDoAnel;
    pincel.fill();
    pincel.clip();
    // Sulcos concêntricos usam uma sequência fixa para manter a textura estável.
    for (let faixa = 0; faixa < 28; faixa++) {
      const larguraDaFaixa = 158 + faixa * 1.95;
      const alturaDaFaixa = 38 + faixa * 0.8;
      pincel.beginPath();
      pincel.ellipse(0, 0, larguraDaFaixa, alturaDaFaixa, 0, inicioDoArco, fimDoArco);
      pincel.lineWidth = faixa % 5 === 0 ? 1.35 : 0.6;
      pincel.strokeStyle = faixa % 3 === 0 ? "#ffffff65" : "#12121345";
      pincel.stroke();
    }
    const rotacaoDosReflexos = (0.9 + tempo * 2.1) % voltaCompleta;
    const intensidadeDaFace = frente ? 1 : 0.67;
    pintarReflexoOrbital(rotacaoDosReflexos, 187, 50, intensidadeDaFace);
    pintarReflexoOrbital(rotacaoDosReflexos + 2.4, 202, 56, intensidadeDaFace * 0.76);
    pintarReflexoOrbital(rotacaoDosReflexos + 4.5, 172, 44, intensidadeDaFace * 0.64);
    pincel.restore();
  }
  // A pálpebra fecha mais rápido do que reabre, com uma pausa curta no meio.
  function aberturaDosOlhos(tempo: number) {
    const faseDaPiscada = (tempo + 1.85) % 4.6;
    if (faseDaPiscada > 0.30) return 1;
    const fechamentoDaPalpebra = Math.min(1, faseDaPiscada / 0.09, (0.30 - faseDaPiscada) / 0.13);
    return 1 - fechamentoDaPalpebra * fechamentoDaPalpebra * (3 - 2 * fechamentoDaPalpebra);
  }
  // As pálpebras inclinadas mantêm a expressão mesmo durante a piscada.
  function pintarOlhoDoMascote(ladoDoOlho: -1 | 1, aberturaDoOlho: number) {
    pincel.save();
    pincel.scale(ladoDoOlho, 1);
    pincel.beginPath();
    pincel.moveTo(17, -4);
    pincel.quadraticCurveTo(34, -11, 53, -21);
    pincel.bezierCurveTo(51, -15 + 18 * aberturaDoOlho, 31, -7 + 21 * aberturaDoOlho, 17, -4);
    pincel.fill();
    pincel.restore();
  }
  // As curvas do rosto seguem a inclinação do visor.
  function pintarExpressao(tempo: number, olhar: DirecaoDoOlhar) {
    pincel.save();
    pincel.translate(302 + olhar.x * 22, 186 + olhar.y * 16);
    pincel.rotate(-0.14 + olhar.x * 0.07);
    if (compacto) pincel.scale(1.12, 1.12);
    pincel.fillStyle = "#e2e2e7";
    const aberturaDoOlho = aberturaDosOlhos(tempo);
    pintarOlhoDoMascote(-1, aberturaDoOlho);
    pintarOlhoDoMascote(1, aberturaDoOlho);
    pincel.beginPath();
    pincel.moveTo(-12, 14);
    pincel.quadraticCurveTo(8, 17, 26, 5);
    pincel.bezierCurveTo(24, 21, 4, 30, -12, 14);
    pincel.fill();
    pincel.restore();
  }
  // Monta a silhueta de trás para frente e aplica a flutuação ao conjunto.
  return function desenharMascote(tempo: number, olhar: DirecaoDoOlhar, repouso: number) {
    const alturaDaFlutuacao = Math.sin(tempo * 1.4) * 5;
    // Na ilha, o contorno claro mantém a silhueta legível mesmo com o corpo escuro.
    const tonsDoCorpo = compacto
      ? ["#77777e", "#535359", "#343438", "#242427"]
      : ["#626269", "#424248", "#29292e", "#141416"];
    const tonsDasPatas = compacto
      ? ["#64646a", "#48484e", "#333337", "#252528"]
      : ["#737377", "#48484d", "#232326", "#161617"];
    pincel.setTransform(1, 0, 0, 1, 0, 0);
    pincel.clearRect(0, 0, tela.width, tela.height);
    const escalaDoMascote = tela.width / (compacto ? 440 : 600);
    const margemEsquerda = compacto ? -80 * escalaDoMascote : 0;
    const margemSuperior = compacto ? -70 * escalaDoMascote : 0;
    pincel.setTransform(escalaDoMascote, 0, 0, escalaDoMascote, margemEsquerda, margemSuperior);
    if (repouso < 1) {
      pincel.save();
      const escalaDoAstro = 1 - repouso * 0.81;
      pincel.translate(300 * (1 - escalaDoAstro), 211 * (1 - escalaDoAstro));
      pincel.scale(escalaDoAstro, escalaDoAstro);
      pincel.globalAlpha = 1 - repouso;
      pintarVolume(300, 367, 128, 15, 0, ["#00000075", "#00000036", "#00000000"]);
      pincel.save();
      pincel.translate(0, alturaDaFlutuacao);
      pintarArcoOrbital(false, tempo);
      if (mostrarBracos) {
        pintarVolume(202, 164, 26, 66, -0.58 + Math.sin(tempo * 1.4) * 0.04, tonsDasPatas);
        pintarVolume(405, 149, 24, 62, 0.47, tonsDasPatas);
      }
      pintarVolume(247, 327, 27, 38, 0.38, tonsDasPatas);
      pintarVolume(351, 326, 27, 38, -0.24, tonsDasPatas);
      pintarVolume(301, 211, 130, 132, -0.15, tonsDoCorpo, compacto ? "#aaaab1be" : "#85858b9e");
      pintarVolume(302, 196, 88, 81, -0.16, ["#38383c", "#1c1c20", "#121213"], "#99999e73");
      pintarExpressao(tempo, olhar);
      pintarArcoOrbital(true, tempo);
      pincel.restore();
      pincel.restore();
    }
    if (repouso > 0) pintarEstrelaDoMascote(pincel, tempo, repouso);
  }
}

