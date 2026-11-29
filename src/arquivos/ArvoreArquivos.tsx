// Árvore recursiva de pastas e arquivos do explorador com marcador, cor personalizada
// e menu de opções ao clicar com botão direito ou no botão lateral.

import { useEffect, useState, type MouseEvent, type PointerEvent } from "react";
import { Bookmark, ChevronDown, ChevronRight, File, FileText, Folder, FolderOpen, MoreHorizontal } from "lucide-react";
import type { NoArvore } from "../cofre/chamadasCofre";

interface Props {
  no: NoArvore;
  nivel?: number;
  caminhoDaNotaAberta?: string | null;
  marcadores?: Set<string>;
  cores?: Record<string, string>;
  caminhoArrastado?: string | null;
  pastaDestinoHover?: string | null;
  aoAbrirNota?: (caminhoDaNota: string) => void;
  aoAbrirMenu?: (no: NoArvore, x: number, y: number) => void;
  aoIniciarArraste?: (no: NoArvore, evento: PointerEvent<HTMLElement>) => void;
  deveIgnorarClique?: () => boolean;
}

function ehArquivoMarkdown(nomeDoArquivo: string): boolean {
  return /\.md$/i.test(nomeDoArquivo);
}

/** Exibe cada pasta ou arquivo na árvore com suporte a clique direito e cor personalizada. */
export function ArvoreArquivos({
  no,
  nivel = 0,
  caminhoDaNotaAberta = null,
  marcadores,
  cores,
  caminhoArrastado = null,
  pastaDestinoHover = null,
  aoAbrirNota,
  aoAbrirMenu,
  aoIniciarArraste,
  deveIgnorarClique,
}: Props) {
  const [estaAberta, setEstaAberta] = useState(nivel === 0);
  const recuoEsquerdo = { paddingLeft: 8 + nivel * 14 };
  const corPersonalizada = cores?.[no.caminho];
  const marcado = marcadores?.has(no.caminho) ?? false;
  const sendoArrastado = caminhoArrastado === no.caminho;
  const ehDestinoAtivo = no.pasta && pastaDestinoHover === no.caminho;

  // Abre pasta fechada automaticamente quando o usuário paira um item arrastado sobre ela.
  useEffect(() => {
    if (!no.pasta || estaAberta || !ehDestinoAtivo) return;
    const temporizador = window.setTimeout(() => setEstaAberta(true), 550);
    return () => window.clearTimeout(temporizador);
  }, [no.pasta, estaAberta, ehDestinoAtivo]);

  function abrirMenuPorContexto(evento: MouseEvent) {
    if (!aoAbrirMenu) return;
    evento.preventDefault();
    evento.stopPropagation();
    aoAbrirMenu(no, evento.clientX, evento.clientY);
  }

  function abrirMenuPorBotao(evento: MouseEvent<HTMLButtonElement>) {
    if (!aoAbrirMenu) return;
    evento.stopPropagation();
    const rect = evento.currentTarget.getBoundingClientRect();
    aoAbrirMenu(no, rect.right + 4, rect.top);
  }

  if (!no.pasta) {
    const ehMd = ehArquivoMarkdown(no.nome);
    const estaSelecionada = caminhoDaNotaAberta === no.caminho;
    return (
      <div
        className={`arvore-linha ${sendoArrastado ? "arvore-linha-arrastando" : ""}`}
        data-pasta-destino=""
        onContextMenu={abrirMenuPorContexto}
        onPointerDown={(evento) => aoIniciarArraste?.(no, evento)}
      >
        {ehMd && aoAbrirNota ? (
          <button
            type="button"
            className="item nota-item"
            style={recuoEsquerdo}
            title={no.nome}
            aria-current={estaSelecionada ? "true" : undefined}
            onClick={() => {
              if (!deveIgnorarClique?.()) aoAbrirNota(no.caminho);
            }}
          >
            <FileText size={14} style={corPersonalizada ? { color: corPersonalizada } : undefined} aria-hidden="true" />
            <span className="nome" style={corPersonalizada ? { color: corPersonalizada } : undefined}>
              {no.nome.replace(/\.md$/i, "")}
            </span>
            {marcado && <Bookmark size={11} className="item-marcador" fill="currentColor" aria-hidden="true" />}
          </button>
        ) : (
          <div className="item arquivo" style={recuoEsquerdo} title={no.nome}>
            <File size={14} style={corPersonalizada ? { color: corPersonalizada } : undefined} aria-hidden="true" />
            <span className="nome" style={corPersonalizada ? { color: corPersonalizada } : undefined}>
              {no.nome}
            </span>
          </div>
        )}
        {aoAbrirMenu && (
          <button
            type="button"
            className="arvore-linha-opcoes"
            aria-label={`Opções de ${no.nome}`}
            onClick={abrirMenuPorBotao}
          >
            <MoreHorizontal size={13} aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      <div
        className={`arvore-linha ${sendoArrastado ? "arvore-linha-arrastando" : ""} ${ehDestinoAtivo ? "arvore-linha-destino-valido" : ""}`}
        data-pasta-destino={no.caminho}
        onContextMenu={abrirMenuPorContexto}
        onPointerDown={(evento) => aoIniciarArraste?.(no, evento)}
      >
        <button
          type="button"
          className="item pasta-titulo"
          style={recuoEsquerdo}
          aria-expanded={estaAberta}
          onClick={() => {
            if (!deveIgnorarClique?.()) setEstaAberta(!estaAberta);
          }}
        >
          {estaAberta ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
          {estaAberta ? (
            <FolderOpen size={15} style={corPersonalizada ? { color: corPersonalizada } : undefined} aria-hidden="true" />
          ) : (
            <Folder size={15} style={corPersonalizada ? { color: corPersonalizada } : undefined} aria-hidden="true" />
          )}
          <span className="nome" style={corPersonalizada ? { color: corPersonalizada } : undefined}>
            {no.nome}
          </span>
        </button>
        {aoAbrirMenu && (
          <button
            type="button"
            className="arvore-linha-opcoes"
            aria-label={`Opções de ${no.nome}`}
            onClick={abrirMenuPorBotao}
          >
            <MoreHorizontal size={13} aria-hidden="true" />
          </button>
        )}
      </div>
      {estaAberta &&
        no.filhos.map((filho) => (
          <ArvoreArquivos
            key={filho.caminho}
            no={filho}
            nivel={nivel + 1}
            caminhoDaNotaAberta={caminhoDaNotaAberta}
            marcadores={marcadores}
            cores={cores}
            caminhoArrastado={caminhoArrastado}
            pastaDestinoHover={pastaDestinoHover}
            aoAbrirNota={aoAbrirNota}
            aoAbrirMenu={aoAbrirMenu}
            aoIniciarArraste={aoIniciarArraste}
            deveIgnorarClique={deveIgnorarClique}
          />
        ))}
    </div>
  );
}
