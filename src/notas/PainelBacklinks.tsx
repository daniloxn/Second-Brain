// Painel lateral com links que saem da nota aberta e backlinks que apontam para ela.

import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { backlinksDaNota, type Backlink } from "./chamadasNotas";
import { extrairLinksDeSaida } from "./wikilinks";

interface Props {
  nomeDaNota: string;
  caminhoDaNota: string;
  textoDaNota: string | null;
  versaoDaAtualizacao?: number;
  aoClicarNoWikilink: (alvoDoLink: string) => void;
  aoClicarNoBacklink: (caminhoDeOutraNota: string) => void;
}

export function PainelBacklinks({
  nomeDaNota,
  caminhoDaNota,
  textoDaNota,
  versaoDaAtualizacao = 0,
  aoClicarNoWikilink,
  aoClicarNoBacklink,
}: Props) {
  const [backlinksEncontrados, setBacklinksEncontrados] = useState<Backlink[]>([]);

  const linksDeSaida = useMemo(
    () => (textoDaNota ? extrairLinksDeSaida(textoDaNota) : []),
    [textoDaNota],
  );

  // Carrega os links recebidos quando a nota muda ou quando arquivos do cofre são alterados.
  useEffect(() => {
    let aindaMontado = true;
    backlinksDaNota(caminhoDaNota)
      .then((lista) => {
        if (aindaMontado) setBacklinksEncontrados(lista);
      })
      .catch(() => {
        if (aindaMontado) setBacklinksEncontrados([]);
      });
    return () => {
      aindaMontado = false;
    };
  }, [caminhoDaNota, versaoDaAtualizacao]);

  return (
    <aside className="backlinks" aria-label="Links da nota">
      <div className="backlinks-bloco">
        <h2 className="rotulo">Links nesta nota · {linksDeSaida.length}</h2>
        {linksDeSaida.length === 0 ? (
          <p className="suave pequeno">
            Nenhum link nesta nota ainda. Use [[Nota]] ou [texto](Nota.md) para conectar.
          </p>
        ) : (
          <ul className="lista-backlinks">
            {linksDeSaida.map((link) => (
              <li key={link.alvo.toLowerCase()}>
                <button
                  type="button"
                  className="cartao-backlink cartao-link-saida"
                  onClick={() => aoClicarNoWikilink(link.alvo)}
                >
                  <span className="cartao-link-titulo">
                    <strong>{link.rotulo}</strong>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </span>
                  <span className="trecho">{link.alvo}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="backlinks-bloco">
        <h2 className="rotulo">Links para esta nota · {backlinksEncontrados.length}</h2>
        {backlinksEncontrados.length === 0 ? (
          <p className="suave pequeno">
            Nenhuma nota aponta para esta ainda. Use [[{nomeDaNota}]] em outra nota para criar a conexão.
          </p>
        ) : (
          <ul className="lista-backlinks">
            {backlinksEncontrados.map((backlink) => (
              <li key={`${backlink.caminho}:${backlink.linha}`}>
                <button type="button" className="cartao-backlink" onClick={() => aoClicarNoBacklink(backlink.caminho)}>
                  <strong>{backlink.nome}</strong>
                  <span className="suave pequeno">linha {backlink.linha}</span>
                  <span className="trecho">{backlink.trecho}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
