// Exibe o mascote animado para reutilização em outras telas, sem controlar o chat.
import { useEffect, useRef } from "react";
import { iniciarMascote } from "./desenhoDoMascote";

// A animação acompanha o ciclo de vida da marca que está visível.
export function MascoteDoAgente({ aoConcluirRepouso, acompanharGeometria = false }: {
  aoConcluirRepouso?: () => void; acompanharGeometria?: boolean;
}) {
  const telaDoMascote = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (telaDoMascote.current) return iniciarMascote(telaDoMascote.current, {
      compacto: true,
      acompanharGeometria,
      repousoAposMs: aoConcluirRepouso ? 8000 : undefined,
      aoConcluirRepouso,
    });
  }, [acompanharGeometria, aoConcluirRepouso]);

  return <canvas ref={telaDoMascote} className="mascote-do-agente" width={120} height={87} aria-hidden="true" />;
}
