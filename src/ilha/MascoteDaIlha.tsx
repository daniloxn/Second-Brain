// Exibe a marca animada da ilha, sem controlar a abertura do chat.
import { useEffect, useRef } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { acompanharCursorDaIlha } from "./chamadasIlha";
import { iniciarMascote } from "./desenhoDoMascote";

// A animação acompanha o ciclo de vida da marca que está visível.
export function MascoteDaIlha({ aoConcluirRepouso, acompanharGeometria = false }: {
  aoConcluirRepouso?: () => void; acompanharGeometria?: boolean;
}) {
  const telaDoMascote = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (telaDoMascote.current) return iniciarMascote(telaDoMascote.current, {
      compacto: true,
      acompanharGeometria,
      repousoAposMs: aoConcluirRepouso ? 8000 : undefined,
      aoConcluirRepouso,
      acompanharCursor: isTauri() ? acompanharCursorDaIlha : undefined,
    });
  }, [acompanharGeometria, aoConcluirRepouso]);

  return <canvas ref={telaDoMascote} className="ilha-mascote" width={120} height={87} aria-hidden="true" />;
}
