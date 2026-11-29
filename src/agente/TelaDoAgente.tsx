// Mostra a conversa e o histórico do agente na janela principal, sem abrir outra janela.
import { useCallback, useEffect, useRef } from "react";
import { CabecalhoDaPagina } from "../navegacao/CabecalhoDaPagina";
import { ConversaDoAgente } from "./ConversaDoAgente";
import { FormularioDoPedido } from "./FormularioDoPedido";
import { HistoricoDoAgente } from "./HistoricoDoAgente";
import { useAgente } from "./useAgente";
import { PROVEDORES_DO_AGENTE } from "./useProvedorDoAgente";

interface Props {
  cofre: string;
  pedidoInicial?: string | null;
  aoConsumirPedidoInicial?: () => void;
}

export function TelaDoAgente({ cofre, pedidoInicial, aoConsumirPedidoInicial }: Props) {
  const agente = useAgente();
  const rolagemDaConversa = useRef<HTMLDivElement>(null);
  const acompanharResposta = useRef(true);
  const consumirPedido = useCallback(() => aoConsumirPedidoInicial?.(), [aoConsumirPedidoInicial]);

  // Segue a resposta somente enquanto a pessoa continua no fim da conversa.
  useEffect(() => {
    const rolagem = rolagemDaConversa.current;
    if (rolagem && acompanharResposta.current) rolagem.scrollTop = rolagem.scrollHeight;
  }, [agente.mensagens, agente.respostaParcial]);

  return <div className="pagina tela-do-agente">
    <CabecalhoDaPagina
      rotulo="Inteligência no seu fluxo"
      titulo="Agente"
      descricao="Converse sobre seu cofre e acompanhe as ações realizadas."
    />

    <div className="agente-colunas">
      <section className="painel agente-painel-conversa" aria-label="Conversa com o agente">
        <div className="painel-topo agente-topo-conversa">
          <h3>Conversa</h3>
          <label className="seletor-provedor">
            <span>Provedor</span>
            <select value={agente.estadoDoProvedor?.id ?? ""} onChange={(evento) => void agente.trocarProvedor(evento.target.value)}>
              {!agente.estadoDoProvedor && <option value="">Carregando…</option>}
              {PROVEDORES_DO_AGENTE.map((provedor) => <option key={provedor.id} value={provedor.id}>{provedor.nome}</option>)}
            </select>
          </label>
        </div>
        {agente.mensagemDeErro && <p className="erro" role="alert">{agente.mensagemDeErro}</p>}
        {agente.estadoDoProvedor && !agente.estadoDoProvedor.instalado &&
          <p className="erro" role="alert">{agente.estadoDoProvedor.nome} não foi encontrado. Escolha outro provedor.</p>}
        {agente.aquecimento?.situacao === "falhou" &&
          <p className="suave">Não foi possível preparar a saudação. Você ainda pode enviar uma mensagem. <button type="button" className="botao" onClick={() => void agente.tentarDeNovoAquecimento()}>Tentar novamente</button></p>}
        <div className="agente-rolagem-conversa" ref={rolagemDaConversa} onScroll={(evento) => {
          const rolagem = evento.currentTarget;
          acompanharResposta.current = rolagem.scrollHeight - rolagem.scrollTop - rolagem.clientHeight < 70;
        }}>
          <ConversaDoAgente
            mensagens={agente.mensagens}
            enviando={agente.enviando}
            respostaParcial={agente.respostaParcial}
            passos={agente.passos}
            aprovacoesPendentes={agente.aprovacoesPendentes}
            aoResponderAprovacao={(id, decisao) => void agente.responderAprovacao(id, decisao)}
            aoAprovarPlano={(plano) => void agente.aprovarPlano(plano)}
          />
        </div>
        <FormularioDoPedido
          cofre={cofre}
          desativado={agente.enviando || !agente.estadoDoProvedor?.instalado}
          aoEnviar={(pedido) => void agente.enviarPedido(pedido)}
          pedidoInicial={pedidoInicial}
          aoConsumirPedidoInicial={consumirPedido}
          modo={agente.modoDoPedido}
          aoMudarModo={agente.definirModoDoPedido}
        />
      </section>

      <section className="painel agente-painel-historico" aria-label="Histórico do agente">
        <div className="painel-topo"><h3>Ações no cofre</h3></div>
        <HistoricoDoAgente registros={agente.historico} bloqueado={agente.enviando} aoDesfazer={(id) => void agente.desfazerPedido(id)} />
      </section>
    </div>
  </div>;
}
