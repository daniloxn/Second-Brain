// Painel lateral de arquivos com criação de arquivo/pasta, filtro de marcadores e menu contextual.

import { useState } from "react";
import { createPortal } from "react-dom";
import { Bookmark, File, FilePlus2, FileText, Folder, FolderInput, FolderPlus } from "lucide-react";
import type { NoArvore } from "../cofre/chamadasCofre";
import type { NotaIndice } from "../notas/chamadasNotas";
import { ArvoreArquivos } from "./ArvoreArquivos";
import type { PedidoDeOperacao } from "./DialogoOperacaoArquivo";
import { MenuContextoArquivo, type AlvoDoMenuDeArquivo } from "./MenuContextoArquivo";
import { destinoDeArrasteValido, useArrasteDeArquivos } from "./useArrasteDeArquivos";

interface Props {
  nomeDoCofre: string;
  pastaDoCofre: string;
  arvoreDoCofre: NoArvore;
  indiceDeNotas: NotaIndice[];
  caminhoDaNotaAberta: string | null;
  marcadores: Set<string>;
  cores: Record<string, string>;
  aoAbrirNota: (caminhoDaNota: string) => void;
  aoIniciarOperacao: (pedido: PedidoDeOperacao) => void;
  aoMoverItem: (caminhoOrigem: string, pastaDestino: string) => Promise<void> | void;
  aoDuplicar: (caminho: string) => void;
  aoAlternarMarcador: (caminho: string) => void;
  aoDefinirCor: (caminho: string, cor: string | null) => void;
  aoVerHistorico: (caminho: string, nome: string) => void;
}

/** Exibe árvore do cofre, marcadores rápidos e botões para criar arquivos e pastas. */
export function ExploradorDeArquivos({
  nomeDoCofre,
  pastaDoCofre,
  arvoreDoCofre,
  indiceDeNotas,
  caminhoDaNotaAberta,
  marcadores,
  cores,
  aoAbrirNota,
  aoIniciarOperacao,
  aoMoverItem,
  aoDuplicar,
  aoAlternarMarcador,
  aoDefinirCor,
  aoVerHistorico,
}: Props) {
  const [soMarcadores, setSoMarcadores] = useState(false);
  const [menuAtivo, setMenuAtivo] = useState<AlvoDoMenuDeArquivo | null>(null);
  const { arrastando, pastaDestinoHover, iniciarArraste, deveIgnorarClique } = useArrasteDeArquivos({
    aoMoverItem,
  });

  const notasMarcadas = indiceDeNotas.filter((nota) => marcadores.has(nota.caminho));
  const podeSoltarNaRaiz = arrastando ? destinoDeArrasteValido(arrastando.no, pastaDoCofre) : false;
  const nomePastaDestino =
    pastaDestinoHover === pastaDoCofre
      ? `Raiz (${nomeDoCofre})`
      : pastaDestinoHover?.split(/[\\/]/).filter(Boolean).pop() ?? null;

  return (
    <aside className="explorador" aria-label="Arquivos do cofre">
      <div className="cabecalho-painel explorador-topo">
        <span className="rotulo">{nomeDoCofre}</span>
        <div className="explorador-botoes">
          <button
            type="button"
            className="explorador-acao"
            title="Novo arquivo (.md)"
            aria-label="Novo arquivo"
            onClick={() => aoIniciarOperacao({ tipo: "novo-arquivo", pastaAlvo: pastaDoCofre, tituloPasta: nomeDoCofre })}
          >
            <FilePlus2 size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="explorador-acao"
            title="Nova pasta"
            aria-label="Nova pasta"
            onClick={() => aoIniciarOperacao({ tipo: "nova-pasta", prefixoRelativo: "", tituloPasta: nomeDoCofre })}
          >
            <FolderPlus size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`explorador-acao ${soMarcadores ? "explorador-acao-ativa" : ""}`}
            title={soMarcadores ? "Mostrar todos os arquivos" : "Ver somente marcadores"}
            aria-label="Filtrar marcadores"
            aria-pressed={soMarcadores}
            onClick={() => setSoMarcadores((anterior) => !anterior)}
          >
            <Bookmark size={14} fill={soMarcadores ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="arvore" data-pasta-destino={soMarcadores ? undefined : pastaDoCofre}>
        {!soMarcadores && podeSoltarNaRaiz && (
          <div
            className={`arvore-raiz-alvo ${pastaDestinoHover === pastaDoCofre ? "arvore-linha-destino-valido" : ""}`}
            data-pasta-destino={pastaDoCofre}
          >
            <FolderInput size={13} aria-hidden="true" />
            <span>Soltar na raiz de {nomeDoCofre}</span>
          </div>
        )}
        {soMarcadores ? (
          notasMarcadas.length === 0 ? (
            <p className="explorador-vazio">Nenhuma nota marcada ainda.</p>
          ) : (
            notasMarcadas.map((nota) => {
              const cor = cores[nota.caminho];
              return (
                <button
                  key={nota.caminho}
                  type="button"
                  className="item nota-item"
                  aria-current={caminhoDaNotaAberta === nota.caminho ? "true" : undefined}
                  onClick={() => aoAbrirNota(nota.caminho)}
                >
                  <FileText size={14} style={cor ? { color: cor } : undefined} aria-hidden="true" />
                  <span className="nome" style={cor ? { color: cor } : undefined}>
                    {nota.nome}
                  </span>
                  <Bookmark size={11} className="item-marcador" fill="currentColor" aria-hidden="true" />
                </button>
              );
            })
          )
        ) : (
          arvoreDoCofre.filhos.map((item) => (
            <ArvoreArquivos
              key={item.caminho}
              no={item}
              caminhoDaNotaAberta={caminhoDaNotaAberta}
              marcadores={marcadores}
              cores={cores}
              caminhoArrastado={arrastando?.no.caminho ?? null}
              pastaDestinoHover={pastaDestinoHover}
              aoAbrirNota={aoAbrirNota}
              aoAbrirMenu={(no, x, y) => setMenuAtivo({ no, x, y })}
              aoIniciarArraste={iniciarArraste}
              deveIgnorarClique={deveIgnorarClique}
            />
          ))
        )}
      </div>

      {menuAtivo && (
        <MenuContextoArquivo
          alvo={menuAtivo}
          pastaDoCofre={pastaDoCofre}
          marcado={marcadores.has(menuAtivo.no.caminho)}
          corAtual={cores[menuAtivo.no.caminho] ?? null}
          aoAbrirNota={aoAbrirNota}
          aoIniciarOperacao={aoIniciarOperacao}
          aoDuplicar={aoDuplicar}
          aoAlternarMarcador={aoAlternarMarcador}
          aoDefinirCor={aoDefinirCor}
          aoVerHistorico={aoVerHistorico}
          aoFechar={() => setMenuAtivo(null)}
        />
      )}

      {arrastando &&
        createPortal(
          <div
            className="arraste-fantasma"
            style={{ left: arrastando.x + 12, top: arrastando.y + 12 }}
            aria-hidden="true"
          >
            {arrastando.no.pasta ? (
              <Folder size={14} />
            ) : /\.md$/i.test(arrastando.no.nome) ? (
              <FileText size={14} />
            ) : (
              <File size={14} />
            )}
            <span>{arrastando.no.pasta ? arrastando.no.nome : arrastando.no.nome.replace(/\.md$/i, "")}</span>
            {nomePastaDestino && <small>→ {nomePastaDestino}</small>}
          </div>,
          document.body,
        )}
    </aside>
  );
}
