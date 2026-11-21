// A conversa vive na ilha. Esta tela dá acesso a ela e mostra o histórico das ações do agente no cofre.

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Bot, ShieldCheck } from "lucide-react";
import { abrirChatNaIlha } from "../ilha/chamadasIlha";
import { CabecalhoDaPagina } from "../navegacao/CabecalhoDaPagina";
import { listarHistoricoDoAgente } from "./chamadasAgente";
import { PROVEDORES_DO_AGENTE, useProvedorDoAgente } from "./useProvedorDoAgente";
import { HistoricoDoAgente } from "./HistoricoDoAgente";
import type { RegistroDoAgente } from "./contratoAgente";

interface Props {
  pedidoInicial?: string | null;
  aoConsumirPedidoInicial?: () => void;
}

export function TelaDoAgente({ pedidoInicial, aoConsumirPedidoInicial }: Props) {
  const [historico, setHistorico] = useState<RegistroDoAgente[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const { idDoProvedor, erroDoProvedor, escolherProvedor } = useProvedorDoAgente();

  const atualizar = useCallback(() => {
    void listarHistoricoDoAgente().then(setHistorico).catch((falha) => setErro(String(falha)));
  }, []);

  // O histórico muda na janela da ilha; ao voltar o foco para esta janela, recarrega.
  useEffect(() => {
    atualizar();
    window.addEventListener("focus", atualizar);
    return () => window.removeEventListener("focus", atualizar);
  }, [atualizar]);

  async function abrirConversa() {
    try {
      await abrirChatNaIlha(pedidoInicial ?? null);
      aoConsumirPedidoInicial?.();
      setErro(null);
    } catch (falha) {
      setErro(String(falha));
    }
  }

  return (
    <div className="pagina agente-acesso-ilha">
      <CabecalhoDaPagina
        rotulo="Inteligência no seu fluxo"
        titulo="Agente"
        descricao="Converse com o agente sem sair do que está fazendo. O chat fica na ilha, no topo da tela."
      />

      <div className="provedores" role="radiogroup" aria-label="Provedor do agente">
        {PROVEDORES_DO_AGENTE.map((provedor) => (
          <button
            key={provedor.id}
            type="button"
            role="radio"
            aria-checked={provedor.id === idDoProvedor}
            className="provedor"
            onClick={() => void escolherProvedor(provedor.id)}
          >
            <span className="provedor-marca">{provedor.nome.charAt(0)}</span>
            <span className="provedor-texto">
              <strong>{provedor.nome}</strong>
              <small>{provedor.descricao}</small>
            </span>
            <i className="provedor-estado" aria-hidden="true" />
          </button>
        ))}
      </div>
      {erroDoProvedor && <p className="erro" role="alert">{erroDoProvedor}</p>}

      <section className="painel agente-convite-ilha">
        <span className="agente-convite-icone"><Bot size={22} aria-hidden="true" /></span>
        <div>
          <h3>Seu chat está no topo da tela</h3>
          <p>Notas, tarefas e ideias continuam conectadas ao seu cofre. O provedor escolhido acima vale para os próximos pedidos.</p>
        </div>
        <button type="button" className="botao-acao" onClick={() => void abrirConversa()}>
          {pedidoInicial ? "Levar documentos para o chat" : "Abrir conversa"}
          <ArrowUpRight size={14} aria-hidden="true" />
        </button>
      </section>
      {erro && <p className="erro" role="alert">{erro}</p>}

      <div className="agente-colunas">
        <section className="painel" aria-label="Histórico do agente">
          <div className="painel-topo">
            <h3>Ações no cofre</h3>
          </div>
          <p className="suave pequeno agente-historico-dica">Para desfazer uma ação, abra Opções na ilha.</p>
          <HistoricoDoAgente registros={historico} bloqueado aoDesfazer={() => {}} />
        </section>
        <aside className="painel agente-permissoes">
          <div className="painel-topo"><h3>Permissões</h3></div>
          <p className="agente-permissoes-texto">
            <ShieldCheck size={15} aria-hidden="true" />
            Você mantém o controle. Cada ação do agente no cofre fica registrada ao lado e pode ser desfeita pela ilha.
          </p>
        </aside>
      </div>
    </div>
  );
}
