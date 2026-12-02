// Cartão discreto exibido quando o usuário seleciona uma estrela no universo 3D.
// Mostra quantidade de ligações, pasta, conexões diretas e ação para ler a nota.

import { ArrowRight, ArrowUpRight, Folder, Sparkles, X } from "lucide-react";
import type { GrafoDoCofre } from "./contratoGrafo";

interface Props {
  grafo: GrafoDoCofre;
  indiceSelecionado: number;
  aoFocarEstrela: (indice: number) => void;
  aoAbrirNota: (caminhoDaNota: string) => void;
  aoFechar: () => void;
}

/** Apresenta detalhes organizados da estrela selecionada sem bloquear o cenário. */
export function CartaoDaEstrelaSelecionada({
  grafo,
  indiceSelecionado,
  aoFocarEstrela,
  aoAbrirNota,
  aoFechar,
}: Props) {
  const no = grafo.nos[indiceSelecionado];
  if (!no) return null;

  const vizinhos = new Set<number>();
  for (const ligacao of grafo.ligacoes) {
    if (ligacao.origem === indiceSelecionado) vizinhos.add(ligacao.destino);
    else if (ligacao.destino === indiceSelecionado) vizinhos.add(ligacao.origem);
  }
  const listaVizinhos = [...vizinhos];

  return (
    <aside className="universo-cartao-estrela" aria-label={`Nota selecionada: ${no.nome}`}>
      <div className="universo-cartao-topo">
        <span className="universo-cartao-selo">
          <Sparkles size={11} aria-hidden="true" />
          <span>Estrela</span>
          <span aria-hidden="true">·</span>
          <span>
            {no.conexoes} {no.conexoes === 1 ? "ligação" : "ligações"}
          </span>
        </span>
        <button type="button" className="universo-cartao-fechar" aria-label="Fechar seleção" onClick={aoFechar}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="universo-cartao-identidade">
        <strong>{no.nome}</strong>
        <span className="universo-cartao-pasta" title={no.pasta || "Raiz da pasta"}>
          <Folder size={12} aria-hidden="true" />
          <span>{no.pasta || "Raiz da pasta"}</span>
        </span>
      </div>

      {listaVizinhos.length > 0 && (
        <div className="universo-cartao-conexoes">
          <div className="universo-cartao-subtitulo">
            <span>Conexões diretas</span>
            <span>{listaVizinhos.length}</span>
          </div>
          <div className="universo-cartao-lista">
            {listaVizinhos.map((indiceVizinho) => {
              const vizinho = grafo.nos[indiceVizinho];
              return (
                <button
                  key={vizinho.caminho}
                  type="button"
                  className="universo-cartao-item"
                  title={vizinho.nome}
                  onClick={() => aoFocarEstrela(indiceVizinho)}
                >
                  <span className="universo-cartao-item-ponto" aria-hidden="true" />
                  <span className="universo-cartao-item-nome">{vizinho.nome}</span>
                  <ArrowRight size={13} className="universo-cartao-item-seta" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      <button type="button" className="botao-acao universo-cartao-abrir" onClick={() => aoAbrirNota(no.caminho)}>
        <span>Ler nota</span>
        <ArrowUpRight size={14} aria-hidden="true" />
      </button>
    </aside>
  );
}
