// Diálogo compacto para criar arquivo/pasta, renomear, mover ou confirmar exclusão.
// Centraliza entrada e validação de erro sem espalhar modais duplicados.

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { NoArvore } from "../cofre/chamadasCofre";

export type PedidoDeOperacao =
  | { tipo: "novo-arquivo"; pastaAlvo: string; tituloPasta: string }
  | { tipo: "nova-pasta"; prefixoRelativo: string; tituloPasta: string }
  | { tipo: "renomear"; caminho: string; nomeAtual: string; ehPasta: boolean }
  | { tipo: "mover"; caminho: string; nomeAtual: string }
  | { tipo: "apagar"; caminho: string; nomeAtual: string; ehPasta: boolean };

interface Props {
  pedido: PedidoDeOperacao;
  pastaDoCofre: string;
  arvoreDoCofre: NoArvore;
  aoConfirmar: (valorInformado: string) => Promise<void>;
  aoFechar: () => void;
}

/** Lista recursivamente todas as pastas disponíveis para mover um arquivo ou pasta. */
function listarPastasDisponiveis(no: NoArvore, pastaDoCofre: string, prefixo = ""): Array<{ caminho: string; rotulo: string }> {
  const opcoes: Array<{ caminho: string; rotulo: string }> = [];
  if (prefixo === "") opcoes.push({ caminho: pastaDoCofre, rotulo: "Raiz da pasta" });
  for (const filho of no.filhos) {
    if (!filho.pasta) continue;
    const rotulo = prefixo ? `${prefixo}/${filho.nome}` : filho.nome;
    opcoes.push({ caminho: filho.caminho, rotulo });
    opcoes.push(...listarPastasDisponiveis(filho, pastaDoCofre, rotulo));
  }
  return opcoes;
}

/** Exibe o formulário adequado à operação solicitada sobre arquivos ou notas. */
export function DialogoOperacaoArquivo({ pedido, pastaDoCofre, arvoreDoCofre, aoConfirmar, aoFechar }: Props) {
  const valorInicial =
    pedido.tipo === "renomear"
      ? pedido.ehPasta
        ? pedido.nomeAtual
        : pedido.nomeAtual.replace(/\.md$/i, "")
      : pedido.tipo === "mover"
        ? pastaDoCofre
        : "";

  const [valor, setValor] = useState(valorInicial);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const pastas = pedido.tipo === "mover" ? listarPastasDisponiveis(arvoreDoCofre, pastaDoCofre) : [];

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErro(null);
    try {
      await aoConfirmar(valor);
      aoFechar();
    } catch (falha) {
      setErro(String(falha));
    } finally {
      setEnviando(false);
    }
  }

  const titulo =
    pedido.tipo === "novo-arquivo"
      ? `Novo arquivo em ${pedido.tituloPasta}`
      : pedido.tipo === "nova-pasta"
        ? `Nova pasta em ${pedido.tituloPasta}`
        : pedido.tipo === "renomear"
          ? `Renomear "${pedido.nomeAtual}"`
          : pedido.tipo === "mover"
            ? `Mover "${pedido.nomeAtual}"`
            : `Apagar "${pedido.nomeAtual}"`;

  return (
    <div
      className="modal-acao-fundo"
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      onPointerDown={(evento) => {
        if (evento.target === evento.currentTarget) aoFechar();
      }}
    >
      <form className="modal-acao-caixa" onSubmit={enviar}>
        <header className="modal-acao-topo">
          <strong>{titulo}</strong>
          <button type="button" className="universo-cartao-fechar" aria-label="Cancelar" onClick={aoFechar}>
            <X size={15} aria-hidden="true" />
          </button>
        </header>

        {pedido.tipo === "apagar" ? (
          <p className="suave">
            {pedido.ehPasta
              ? "Esta ação apagará a pasta e todo o conteúdo dentro dela permanentemente."
              : "Esta ação apagará o arquivo permanentemente do disco."}
          </p>
        ) : pedido.tipo === "mover" ? (
          <label className="modal-acao-campo">
            <span>Pasta de destino</span>
            <select className="campo" value={valor} onChange={(evento) => setValor(evento.target.value)}>
              {pastas.map((pasta) => (
                <option key={pasta.caminho} value={pasta.caminho}>
                  {pasta.rotulo}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="modal-acao-campo">
            <span>{pedido.tipo === "nova-pasta" ? "Nome da pasta" : "Nome do arquivo (.md)"}</span>
            <input
              autoFocus
              className="campo"
              type="text"
              value={valor}
              placeholder={pedido.tipo === "nova-pasta" ? "Ex.: Estudos" : "Ex.: Ideia principal"}
              onChange={(evento) => setValor(evento.target.value)}
            />
          </label>
        )}

        {erro && <p role="alert" className="erro">{erro}</p>}

        <footer className="modal-acao-rodape">
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button
            type="submit"
            disabled={enviando}
            className={pedido.tipo === "apagar" ? "botao modal-acao-perigo" : "botao-acao"}
          >
            {enviando
              ? "Aplicando…"
              : pedido.tipo === "apagar"
                ? "Apagar"
                : pedido.tipo === "mover"
                  ? "Mover"
                  : pedido.tipo === "renomear"
                    ? "Renomear"
                    : "Criar"}
          </button>
        </footer>
      </form>
    </div>
  );
}
