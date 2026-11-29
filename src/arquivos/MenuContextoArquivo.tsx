// Menu flutuante de ações para arquivos e pastas no explorador (clique direito ou botão de opções).
// Dispara comandos de arquivo, marcador, cor e histórico sem alterar a árvore diretamente.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bookmark,
  Copy,
  FilePlus2,
  FolderInput,
  FolderPlus,
  History,
  Link2,
  Pencil,
  Trash2,
} from "lucide-react";
import type { NoArvore } from "../cofre/chamadasCofre";
import { SeletorDeCorDaNota } from "../notas/SeletorDeCorDaNota";
import type { PedidoDeOperacao } from "./DialogoOperacaoArquivo";

export interface AlvoDoMenuDeArquivo {
  no: NoArvore;
  x: number;
  y: number;
}

interface Props {
  alvo: AlvoDoMenuDeArquivo;
  pastaDoCofre: string;
  marcado: boolean;
  corAtual: string | null;
  aoAbrirNota: (caminho: string) => void;
  aoIniciarOperacao: (pedido: PedidoDeOperacao) => void;
  aoDuplicar: (caminho: string) => void;
  aoAlternarMarcador: (caminho: string) => void;
  aoDefinirCor: (caminho: string, cor: string | null) => void;
  aoVerHistorico: (caminho: string, nome: string) => void;
  aoFechar: () => void;
}

/** Exibe as ações disponíveis ao clicar com o botão direito ou no ícone de opções de um item. */
export function MenuContextoArquivo({
  alvo,
  pastaDoCofre,
  marcado,
  corAtual,
  aoAbrirNota,
  aoIniciarOperacao,
  aoDuplicar,
  aoAlternarMarcador,
  aoDefinirCor,
  aoVerHistorico,
  aoFechar,
}: Props) {
  const menuRef = useRef<HTMLDivElement>(null);
  const ehMarkdown = !alvo.no.pasta && /\.md$/i.test(alvo.no.nome);
  const [posicao, setPosicao] = useState<{ left: number; top: number }>({
    left: alvo.x,
    top: alvo.y,
  });

  useLayoutEffect(() => {
    const elemento = menuRef.current;
    if (!elemento) return;
    const retangulo = elemento.getBoundingClientRect();
    const margem = 8;
    const esquerdaAjustada = Math.max(
      margem,
      Math.min(alvo.x, window.innerWidth - retangulo.width - margem),
    );
    const topoAjustado = Math.max(
      margem,
      Math.min(alvo.y, window.innerHeight - retangulo.height - margem),
    );
    setPosicao((anterior) =>
      anterior.left === esquerdaAjustada && anterior.top === topoAjustado
        ? anterior
        : { left: esquerdaAjustada, top: topoAjustado },
    );
  }, [alvo.x, alvo.y, alvo.no.caminho]);

  useEffect(() => {
    function aoPressionar(evento: KeyboardEvent) {
      if (evento.key === "Escape") aoFechar();
    }
    function aoClicarFora(evento: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(evento.target as Node)) aoFechar();
    }
    window.addEventListener("keydown", aoPressionar);
    window.addEventListener("pointerdown", aoClicarFora);
    window.addEventListener("resize", aoFechar);
    return () => {
      window.removeEventListener("keydown", aoPressionar);
      window.removeEventListener("pointerdown", aoClicarFora);
      window.removeEventListener("resize", aoFechar);
    };
  }, [aoFechar]);

  const prefixoRelativo = alvo.no.caminho.slice(pastaDoCofre.length).replace(/^[\\/]+/, "");

  const menuRenderizado = (
    <div ref={menuRef} className="menu-contexto-arquivo" style={posicao} role="menu" aria-label={`Ações de ${alvo.no.nome}`}>
      {alvo.no.pasta ? (
        <>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              aoIniciarOperacao({ tipo: "novo-arquivo", pastaAlvo: alvo.no.caminho, tituloPasta: alvo.no.nome });
              aoFechar();
            }}
          >
            <FilePlus2 size={14} aria-hidden="true" />
            <span>Novo arquivo aqui</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              aoIniciarOperacao({ tipo: "nova-pasta", prefixoRelativo, tituloPasta: alvo.no.nome });
              aoFechar();
            }}
          >
            <FolderPlus size={14} aria-hidden="true" />
            <span>Nova subpasta</span>
          </button>
        </>
      ) : (
        <>
          {ehMarkdown && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                aoAbrirNota(alvo.no.caminho);
                aoFechar();
              }}
            >
              <FilePlus2 size={14} aria-hidden="true" />
              <span>Abrir e ler nota</span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              aoAlternarMarcador(alvo.no.caminho);
              aoFechar();
            }}
          >
            <Bookmark size={14} aria-hidden="true" />
            <span>{marcado ? "Remover marcador" : "Adicionar marcador"}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              aoDuplicar(alvo.no.caminho);
              aoFechar();
            }}
          >
            <Copy size={14} aria-hidden="true" />
            <span>Fazer uma cópia</span>
          </button>
          {ehMarkdown && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                aoVerHistorico(alvo.no.caminho, alvo.no.nome.replace(/\.md$/i, ""));
                aoFechar();
              }}
            >
              <History size={14} aria-hidden="true" />
              <span>Ver histórico de versão</span>
            </button>
          )}
        </>
      )}

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          aoIniciarOperacao({ tipo: "renomear", caminho: alvo.no.caminho, nomeAtual: alvo.no.nome, ehPasta: alvo.no.pasta });
          aoFechar();
        }}
      >
        <Pencil size={14} aria-hidden="true" />
        <span>Renomear</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          aoIniciarOperacao({ tipo: "mover", caminho: alvo.no.caminho, nomeAtual: alvo.no.nome });
          aoFechar();
        }}
      >
        <FolderInput size={14} aria-hidden="true" />
        <span>Mover para…</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          void navigator.clipboard?.writeText(alvo.no.caminho);
          aoFechar();
        }}
      >
        <Link2 size={14} aria-hidden="true" />
        <span>Copiar caminho</span>
      </button>

      <div className="menu-contexto-cor">
        <small>Cor no explorador e universo</small>
        <SeletorDeCorDaNota corAtual={corAtual} aoEscolherCor={(cor) => aoDefinirCor(alvo.no.caminho, cor)} />
      </div>

      <button
        type="button"
        role="menuitem"
        className="menu-contexto-perigo"
        onClick={() => {
          aoIniciarOperacao({ tipo: "apagar", caminho: alvo.no.caminho, nomeAtual: alvo.no.nome, ehPasta: alvo.no.pasta });
          aoFechar();
        }}
      >
        <Trash2 size={14} aria-hidden="true" />
        <span>{alvo.no.pasta ? "Apagar pasta" : "Apagar arquivo"}</span>
      </button>
    </div>
  );

  return createPortal(menuRenderizado, document.body);
}
