// Cabeçalho de cada página (aba): rótulo pequeno, título, frase e, opcionalmente, uma ação à direita.
// Só desenha; quem usa decide o texto e a ação.

import type { ReactNode } from "react";

interface Props {
  rotulo: string;
  titulo: string;
  descricao: string;
  /** Botão ou texto mostrado à direita do título. */
  acao?: ReactNode;
}

export function CabecalhoDaPagina({ rotulo, titulo, descricao, acao }: Props) {
  return (
    <section className="pagina-intro">
      <div>
        <div className="pagina-rotulo">{rotulo}</div>
        <h2>{titulo}</h2>
        <p>{descricao}</p>
      </div>
      {acao && <div className="pagina-acao">{acao}</div>}
    </section>
  );
}
