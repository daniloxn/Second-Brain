// Cofre aberto: lista de credenciais com busca à esquerda e os detalhes da escolhida à direita.
// Nunca mostra a senha; só pede ao pai para copiá-la ou apagar o registro.

import { useState } from "react";
import { Copy, KeyRound, Trash2 } from "lucide-react";
import type { ResumoDeSegredo } from "./contratoSegredos";

interface Props {
  segredos: ResumoDeSegredo[];
  aoCopiar: (segredo: ResumoDeSegredo) => void;
  aoApagar: (segredo: ResumoDeSegredo) => void;
}

/** Iniciais do título para o "logo" da credencial. Ex.: "Conta GitHub" vira "CG". */
function iniciaisDoTitulo(titulo: string): string {
  const palavras = titulo.trim().split(/\s+/).filter(Boolean);
  return (palavras.length > 1 ? palavras[0][0] + palavras[1][0] : titulo.trim().slice(0, 2)).toUpperCase();
}

export function ListaEDetalheDeSegredos({ segredos, aoCopiar, aoApagar }: Props) {
  const [idEscolhido, setIdEscolhido] = useState<string | null>(null);
  const [termoDeBusca, setTermoDeBusca] = useState("");

  const termo = termoDeBusca.trim().toLowerCase();
  const segredosVisiveis = segredos.filter((segredo) => !termo || `${segredo.titulo} ${segredo.usuario}`.toLowerCase().includes(termo));
  const segredoAtual = segredos.find((segredo) => segredo.id === idEscolhido) ?? segredosVisiveis[0] ?? null;

  return (
    <div className="cofre-colunas">
      <section className="painel cofre-lista" aria-label="Credenciais">
        <div className="cofre-lista-topo">
          <strong>{segredos.length === 1 ? "1 item" : `${segredos.length} itens`}</strong>
          <input
            type="search"
            className="filtros-busca"
            placeholder="Buscar"
            aria-label="Buscar credenciais"
            value={termoDeBusca}
            onChange={(evento) => setTermoDeBusca(evento.target.value)}
          />
        </div>
        {segredosVisiveis.length === 0 ? (
          <p className="painel-vazio">{segredos.length === 0 ? "Ainda não há credenciais salvas neste cofre." : "Nenhum item corresponde à busca."}</p>
        ) : (
          segredosVisiveis.map((segredo) => (
            <button
              key={segredo.id}
              type="button"
              className="cofre-entrada"
              aria-current={segredo.id === segredoAtual?.id ? "true" : undefined}
              onClick={() => setIdEscolhido(segredo.id)}
            >
              <span className="cofre-logo">{iniciaisDoTitulo(segredo.titulo)}</span>
              <span className="cofre-entrada-texto">
                <strong>{segredo.titulo}</strong>
                <small>{segredo.usuario || "Sem usuário"}</small>
              </span>
            </button>
          ))
        )}
      </section>

      <aside className="painel cofre-detalhe" aria-label="Detalhes do item">
        {segredoAtual ? (
          <>
            <span className="cofre-logo cofre-logo-grande">{iniciaisDoTitulo(segredoAtual.titulo)}</span>
            <h3>{segredoAtual.titulo}</h3>
            <div className="cofre-campo">
              <span className="cofre-campo-rotulo">Usuário</span>
              <span className="cofre-campo-valor">{segredoAtual.usuario || "—"}</span>
            </div>
            <div className="cofre-campo">
              <span className="cofre-campo-rotulo">Senha</span>
              <span className="cofre-campo-valor"><KeyRound size={13} aria-hidden="true" /> ••••••</span>
            </div>
            {segredoAtual.anotacoes && (
              <div className="cofre-campo">
                <span className="cofre-campo-rotulo">Anotações</span>
                <span className="cofre-campo-valor cofre-anotacoes">{segredoAtual.anotacoes}</span>
              </div>
            )}
            <div className="cofre-detalhe-acoes">
              <button type="button" className="botao-acao" onClick={() => aoCopiar(segredoAtual)}>
                <Copy size={13} aria-hidden="true" /> Copiar senha
              </button>
              <button type="button" className="botao-secundario" aria-label={`Apagar ${segredoAtual.titulo}`} onClick={() => aoApagar(segredoAtual)}>
                <Trash2 size={13} aria-hidden="true" /> Apagar
              </button>
            </div>
          </>
        ) : (
          <p className="painel-vazio">Escolha um item da lista para ver os detalhes.</p>
        )}
      </aside>
    </div>
  );
}
