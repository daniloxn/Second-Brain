// Desenha a forma de repouso sem depender do relógio ou dos eventos da ilha.

// O halo fica concentrado no centro para a estrela continuar legível em tamanho pequeno.
export function pintarEstrelaDoMascote(pincel: CanvasRenderingContext2D, tempo: number, progresso: number) {
  pincel.save();
  pincel.translate(300, 211);
  const pulsacao = 1 + Math.sin(tempo * 2.4) * 0.045;
  const escalaDaEstrela = (0.72 + 0.28 * progresso) * pulsacao;
  pincel.scale(escalaDaEstrela, escalaDaEstrela);
  pincel.globalAlpha = progresso;

  const haloDaEstrela = pincel.createRadialGradient(0, 0, 0, 0, 0, 95);
  haloDaEstrela.addColorStop(0, "#f2f2f3a0");
  haloDaEstrela.addColorStop(0.4, "#d9d9dd38");
  haloDaEstrela.addColorStop(1, "#d9d9dd00");
  pincel.fillStyle = haloDaEstrela;
  pincel.beginPath();
  pincel.arc(0, 0, 95, 0, 2 * Math.PI);
  pincel.fill();

  pincel.fillStyle = "#f2f2f3";
  pincel.beginPath();
  pincel.moveTo(0, -76);
  pincel.quadraticCurveTo(10, -11, 62, 0);
  pincel.quadraticCurveTo(10, 11, 0, 76);
  pincel.quadraticCurveTo(-10, 11, -62, 0);
  pincel.quadraticCurveTo(-10, -11, 0, -76);
  pincel.fill();
  pincel.restore();
}
