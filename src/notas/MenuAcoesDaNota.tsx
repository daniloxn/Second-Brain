// Menu de ações da nota aberta: marcador, cor, renomear, duplicar, mover, histórico e exclusão.
// Fica na barra superior da nota sem ocupar espaço permanente do leitor.

import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Copy,
  FolderInput,
  History,
  Link2,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import type { PedidoDeOperacao } from "../arquivos/DialogoOperacaoArquivo";
import { SeletorDeCorDaNota } from "./SeletorDeCorDaNota";

interface Props {
  caminhoDaNota: string;
  nomeDaNota: string;
  textoDaNota: string | null;
  marcado: boolean;
  corAtual: string | null;
  aoAlternarMarcador: () => void;
  aoDefinirCor: (cor: string | null) => void;
  aoDuplicar: () => void;
  aoIniciarOperacao: (pedido: PedidoDeOperacao) => void;
  aoAbrirHistorico: () => void;
}

/** Botão de opções da nota aberta com ações de organização, cor e histórico de versões. */
export function MenuAcoesDaNota({
  caminhoDaNota,
  nomeDaNota,
  textoDaNota,
  marcado,
  corAtual,
  aoAlternarMarcador,
  aoDefinirCor,
  aoDuplicar,
  aoIniciarOperacao,
  aoAbrirHistorico,
}: Props) {
  const [aberto, setAberto] = useState(false);
  const recipiente = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    function aoPressionar(evento: KeyboardEvent) {
      if (evento.key === "Escape") setAberto(false);
    }
    function aoClicarFora(evento: MouseEvent) {
      if (recipiente.current && !recipiente.current.contains(evento.target as Node)) setAberto(false);
    }
    window.addEventListener("keydown", aoPressionar);
    window.addEventListener("pointerdown", aoClicarFora);
    return () => {
      window.removeEventListener("keydown", aoPressionar);
      window.removeEventListener("pointerdown", aoClicarFora);
    };
  }, [aberto]);

  return (
    <div ref={recipiente} className="nota-menu-acoes">
      <button
        type="button"
        className={`botao ${marcado ? "nota-botao-marcado" : ""}`}
        aria-label={marcado ? "Remover dos marcadores" : "Adicionar aos marcadores"}
        aria-pressed={marcado}
        title={marcado ? "Remover marcador" : "Marcar nota"}
        onClick={aoAlternarMarcador}
      >
        <Bookmark size={14} fill={marcado ? "currentColor" : "none"} aria-hidden="true" />
      </button>

      <button
        type="button"
        className="botao"
        aria-label="Mais opções da nota"
        aria-expanded={aberto}
        title="Opções da nota"
        onClick={() => setAberto((anterior) => !anterior)}
      >
        <MoreHorizontal size={15} aria-hidden="true" />
      </button>

      {aberto && (
        <div className="menu-contexto-arquivo nota-menu-dropdown" role="menu" aria-label="Opções da nota">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAberto(false);
              aoAbrirHistorico();
            }}
          >
            <History size={14} aria-hidden="true" />
            <span>Ver histórico de versão</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAberto(false);
              aoIniciarOperacao({ tipo: "renomear", caminho: caminhoDaNota, nomeAtual: `${nomeDaNota}.md`, ehPasta: false });
            }}
          >
            <Pencil size={14} aria-hidden="true" />
            <span>Renomear nota</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAberto(false);
              aoDuplicar();
            }}
          >
            <Copy size={14} aria-hidden="true" />
            <span>Fazer uma cópia</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAberto(false);
              aoIniciarOperacao({ tipo: "mover", caminho: caminhoDaNota, nomeAtual: `${nomeDaNota}.md` });
            }}
          >
            <FolderInput size={14} aria-hidden="true" />
            <span>Mover para pasta…</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              if (textoDaNota !== null) void navigator.clipboard?.writeText(textoDaNota);
              setAberto(false);
            }}
          >
            <Link2 size={14} aria-hidden="true" />
            <span>Copiar conteúdo Markdown</span>
          </button>

          <div className="menu-contexto-cor">
            <small>Cor da nota e estrela</small>
            <SeletorDeCorDaNota corAtual={corAtual} aoEscolherCor={aoDefinirCor} />
          </div>

          <button
            type="button"
            role="menuitem"
            className="menu-contexto-perigo"
            onClick={() => {
              setAberto(false);
              aoIniciarOperacao({ tipo: "apagar", caminho: caminhoDaNota, nomeAtual: `${nomeDaNota}.md`, ehPasta: false });
            }}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Apagar nota</span>
          </button>
        </div>
      )}
    </div>
  );
}
