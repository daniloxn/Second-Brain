// Fileira de cartões de número no topo de uma página (rótulo, valor grande e uma nota).
// Só desenha; os números vêm prontos de quem usa.

import type { LucideIcon } from "lucide-react";

export interface CartaoDeNumero {
  rotulo: string;
  valor: number | string;
  /** Texto pequeno depois do valor, como "/ 5". */
  complemento?: string;
  nota: string;
  icone: LucideIcon;
  aoAbrir?: () => void;
}

interface Props {
  cartoes: CartaoDeNumero[];
}

export function CartoesDeNumero({ cartoes }: Props) {
  return (
    <section className="resumo-numeros" aria-label="Resumo">
      {cartoes.map((cartao) => {
        const conteudo = <>
          <span className="numero-topo">
            {cartao.rotulo}
            <span className="numero-icone"><cartao.icone size={14} aria-hidden="true" /></span>
          </span>
          <span className="numero-valor">
            {cartao.valor}
            {cartao.complemento && <span className="numero-total"> {cartao.complemento}</span>}
          </span>
          <span className="numero-nota">{cartao.nota}</span>
        </>;
        return cartao.aoAbrir
          ? <button key={cartao.rotulo} type="button" className="numero" onClick={cartao.aoAbrir}>{conteudo}</button>
          : <article key={cartao.rotulo} className="numero">{conteudo}</article>;
      })}
    </section>
  );
}
