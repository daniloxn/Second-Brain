// Tela de uma nota aberta: barra de ações, leitor/editor Markdown, opções da nota e backlinks.
// Quem usa deve passar `key={caminhoDaNota}`, para que cada nota comece do zero.

import { useState } from "react";
import { ArrowLeft, BookOpen, PanelRightClose, PanelRightOpen, Pencil } from "lucide-react";
import type { PedidoDeOperacao } from "../arquivos/DialogoOperacaoArquivo";
import { FaixaDeConflito } from "./FaixaDeConflito";
import { EditorMarkdown } from "./EditorMarkdown";
import { LeituraMarkdown } from "./LeituraMarkdown";
import { MenuAcoesDaNota } from "./MenuAcoesDaNota";
import { caminhoRelativoAoCofre, nomeDaNotaPeloCaminho } from "./nomesDeNota";
import { PainelBacklinks } from "./PainelBacklinks";
import { useSalvamentoDaNota, type EstadoDoSalvamento } from "./useSalvamentoDaNota";

const ROTULO_DO_ESTADO: Record<EstadoDoSalvamento, string> = {
  carregando: "Carregando…",
  salvo: "Salvo",
  editando: "Editando…",
  salvando: "Salvando…",
  conflito: "Conflito com o disco",
  erro: "Não foi possível salvar",
};

type ModoDeVisualizacao = "editar" | "ler";

interface Props {
  caminhoDaNota: string;
  pastaDoCofre: string;
  versaoDaAtualizacao: number;
  marcado: boolean;
  corAtual: string | null;
  aoClicarNoWikilink: (alvoDoLink: string) => void;
  aoClicarNoBacklink: (caminhoDaNota: string) => void;
  aoVoltarParaLista: () => void;
  aoAlternarMarcador: () => void;
  aoDefinirCor: (cor: string | null) => void;
  aoDuplicar: () => void;
  aoIniciarOperacao: (pedido: PedidoDeOperacao) => void;
  aoAbrirHistorico: () => void;
}

/** Exibe leitura ou edição de uma nota com barra de ações completa e backlinks. */
export function NotaAberta({
  caminhoDaNota,
  pastaDoCofre,
  versaoDaAtualizacao,
  marcado,
  corAtual,
  aoClicarNoWikilink,
  aoClicarNoBacklink,
  aoVoltarParaLista,
  aoAlternarMarcador,
  aoDefinirCor,
  aoDuplicar,
  aoIniciarOperacao,
  aoAbrirHistorico,
}: Props) {
  const {
    textoDaTela,
    estadoDoSalvamento,
    mensagemDeErro,
    versaoDoTexto,
    aoMudarTexto,
    salvarAgora,
    usarVersaoDoDisco,
    manterMinhaVersao,
  } = useSalvamentoDaNota(caminhoDaNota, versaoDaAtualizacao);
  const [modoDeVisualizacao, setModoDeVisualizacao] = useState<ModoDeVisualizacao>("ler");
  const [linksLateraisAbertos, setLinksLateraisAbertos] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("segundo-cerebro:barra-links-aberta") !== "false";
    } catch {
      return true;
    }
  });

  function alternarLinksLaterais() {
    setLinksLateraisAbertos((anterior) => {
      const proximo = !anterior;
      try {
        window.localStorage.setItem("segundo-cerebro:barra-links-aberta", String(proximo));
      } catch {
        // Ignora indisponibilidade de armazenamento local.
      }
      return proximo;
    });
  }

  const nomeDaNota = nomeDaNotaPeloCaminho(caminhoDaNota);
  const caminhoRelativo = caminhoRelativoAoCofre(caminhoDaNota, pastaDoCofre);

  return (
    <div className="nota">
      <header className="barra-nota">
        <button type="button" className="botao" onClick={aoVoltarParaLista} aria-label="Voltar para a lista de notas">
          <ArrowLeft size={15} aria-hidden="true" />
          <span className="texto-botao">Notas</span>
        </button>

        <div className="segmentado" role="group" aria-label="Modo de visualização">
          <button type="button" aria-pressed={modoDeVisualizacao === "editar"} onClick={() => setModoDeVisualizacao("editar")}>
            <Pencil size={14} aria-hidden="true" />
            Editar
          </button>
          <button type="button" aria-pressed={modoDeVisualizacao === "ler"} onClick={() => setModoDeVisualizacao("ler")}>
            <BookOpen size={14} aria-hidden="true" />
            Ler
          </button>
        </div>

        <span className={`status status-${estadoDoSalvamento}`} aria-live="polite">
          {ROTULO_DO_ESTADO[estadoDoSalvamento]}
        </span>

        <button
          type="button"
          className="botao"
          aria-label={linksLateraisAbertos ? "Recolher painel de links" : "Mostrar painel de links"}
          aria-pressed={linksLateraisAbertos}
          title={linksLateraisAbertos ? "Recolher links da nota" : "Mostrar links da nota"}
          onClick={alternarLinksLaterais}
        >
          {linksLateraisAbertos ? <PanelRightClose size={15} aria-hidden="true" /> : <PanelRightOpen size={15} aria-hidden="true" />}
        </button>

        <MenuAcoesDaNota
          caminhoDaNota={caminhoDaNota}
          nomeDaNota={nomeDaNota}
          textoDaNota={textoDaTela}
          marcado={marcado}
          corAtual={corAtual}
          aoAlternarMarcador={aoAlternarMarcador}
          aoDefinirCor={aoDefinirCor}
          aoDuplicar={aoDuplicar}
          aoIniciarOperacao={aoIniciarOperacao}
          aoAbrirHistorico={aoAbrirHistorico}
        />
      </header>

      {mensagemDeErro && <p role="alert" className="erro faixa">{mensagemDeErro}</p>}
      {estadoDoSalvamento === "conflito" && (
        <FaixaDeConflito aoUsarDoDisco={usarVersaoDoDisco} aoManterMinha={manterMinhaVersao} />
      )}

      <div className={`nota-corpo ${linksLateraisAbertos ? "" : "nota-corpo-sem-backlinks"}`}>
        <div className="nota-area">
          <div className="nota-cabecalho">
            <h1 className="titulo-nota" style={corAtual ? { color: corAtual } : undefined}>
              {nomeDaNota}
            </h1>
            <span className="caminho" title={caminhoDaNota}>{caminhoRelativo}</span>
          </div>

          {textoDaTela === null ? (
            <p className="suave">Carregando nota…</p>
          ) : modoDeVisualizacao === "editar" ? (
            <EditorMarkdown
              key={versaoDoTexto}
              textoInicial={textoDaTela}
              aoMudarTexto={aoMudarTexto}
              aoSalvarAgora={salvarAgora}
            />
          ) : (
            <div className="leitura">
              <LeituraMarkdown textoDaNota={textoDaTela} aoClicarNoWikilink={aoClicarNoWikilink} />
            </div>
          )}
        </div>

        {linksLateraisAbertos && (
          <PainelBacklinks
            nomeDaNota={nomeDaNota}
            caminhoDaNota={caminhoDaNota}
            textoDaNota={textoDaTela}
            versaoDaAtualizacao={versaoDaAtualizacao}
            aoClicarNoWikilink={aoClicarNoWikilink}
            aoClicarNoBacklink={aoClicarNoBacklink}
          />
        )}
      </div>
    </div>
  );
}
