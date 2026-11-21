import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { ArrowUpRight, ChevronDown, ChevronUp, LayoutGrid, MessageCircle, Power, Settings, Settings2, X } from "lucide-react";
import { cofreAtual } from "../cofre/chamadasCofre";
import { useAgente } from "../agente/useAgente";
import { ConversaDoAgente } from "../agente/ConversaDoAgente";
import { FormularioDoPedido } from "../agente/FormularioDoPedido";
import { HistoricoDoAgente } from "../agente/HistoricoDoAgente";
import { abrirJanelaPrincipal, dimensionarIlha, encerrarAplicativo, type SecaoDaJanelaPrincipal } from "./chamadasIlha";
import { MascoteDaIlha } from "./MascoteDaIlha";
import { ResumoDaIlha } from "./ResumoDaIlha";
import { acompanharRecorteDaIlha, usaRecorteNativoDaIlha } from "./recorteDaIlha";

export function IlhaDoChat() {
  const inicializacaoDaIlha = useRef<Promise<void> | null>(null);
  const recorteNativo = usaRecorteNativoDaIlha();
  const [expandida, setExpandida] = useState(false);
  const [abaEmRepouso, setAbaEmRepouso] = useState(false);
  const [movimentoDaAba, setMovimentoDaAba] = useState<"recolhendo" | "despertando" | null>(null);
  const [conversaAberta, setConversaAberta] = useState(false);
  const [cofre, setCofre] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [pedido, setPedido] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // Acende quando o agente termina com a ilha recolhida, para a pessoa notar a resposta pronta.
  const [respostaNova, setRespostaNova] = useState(false);
  const expandidaAtual = useRef(false);
  const ocupadoAntes = useRef(false);
  const transicao = useRef(false);
  const botaoAbrir = useRef<HTMLButtonElement>(null);
  const painelDaIlha = useRef<HTMLDivElement>(null);
  const superficieDaIlha = useRef<HTMLElement>(null);
  const despertarPendente = useRef(false);

  // Ignora o primeiro valor: só uma rodada que estava em andamento pode terminar com resposta nova.
  const aoOcuparChat = useCallback((valor: boolean) => {
    if (ocupadoAntes.current && !valor && !expandidaAtual.current) setRespostaNova(true);
    ocupadoAntes.current = valor;
    setOcupado(valor);
  }, []);

  const atualizarCofre = useCallback(() => {
    if (!isTauri()) {
      setCarregando(false);
      return;
    }
    cofreAtual().then(setCofre).catch(e => setErro(String(e))).finally(() => setCarregando(false));
  }, []);

  const alternar = useCallback(async (abrir: boolean, mostrarConversa = false, repouso = false) => {
    if (transicao.current) return;
    transicao.current = true;
    try {
      if (!recorteNativo) await dimensionarIlha(abrir, mostrarConversa, repouso);
      setAbaEmRepouso(repouso);
      setConversaAberta(abrir && mostrarConversa);
      setExpandida(abrir);
      if (abrir) setMovimentoDaAba(null);
      setErro(null);
      if (abrir) atualizarCofre();
      else if (!repouso && document.activeElement?.closest(".ilha-painel")) {
        requestAnimationFrame(() => botaoAbrir.current?.focus({ preventScroll: true }));
      }
    } catch (e) { setErro(String(e)); }
    finally { transicao.current = false; }
  }, [atualizarCofre, recorteNativo]);

  // Mantém a janela no tamanho original enquanto a aba encolhe visualmente.
  const recolherParaRepouso = useCallback(() => {
    setMovimentoDaAba("recolhendo");
  }, []);

  useLayoutEffect(() => {
    const superficie = superficieDaIlha.current;
    if (!superficie) return;
    let vigente = true;
    // A rolagem continua disponível durante o movimento, com o indicador oculto até a forma assentar.
    void getComputedStyle(superficie).width;
    const animacoesDaForma = superficie.getAnimations();
    superficie.toggleAttribute("data-ilha-em-movimento", animacoesDaForma.length > 0);
    void Promise.allSettled(animacoesDaForma.map(animacao => animacao.finished)).then(async () => {
      if (!vigente) return;
      superficie.removeAttribute("data-ilha-em-movimento");
      if (!movimentoDaAba || abaEmRepouso || expandida) return;
      if (movimentoDaAba === "recolhendo") {
        await alternar(false, false, true);
        if (despertarPendente.current) {
          despertarPendente.current = false;
          setMovimentoDaAba("despertando");
          await alternar(false);
          return;
        }
      }
      if (vigente || movimentoDaAba === "recolhendo") setMovimentoDaAba(null);
    });
    return () => { vigente = false; };
  }, [abaEmRepouso, alternar, conversaAberta, expandida, movimentoDaAba]);

  // A janela s? aparece depois da aplica??o do primeiro recorte.
  useLayoutEffect(() => {
    const superficie = superficieDaIlha.current;
    if (!isTauri() || !superficie) return;
    let vigente = true;
    let pararRecorte: (() => void) | undefined;
    inicializacaoDaIlha.current ??= dimensionarIlha(false);
    void inicializacaoDaIlha.current.then(() => {
      if (vigente && recorteNativo) pararRecorte = acompanharRecorteDaIlha(superficie, setErro);
    }).catch(erro => { if (vigente) setErro(String(erro)); });
    return () => { vigente = false; pararRecorte?.(); };
  }, [recorteNativo]);

  // O primeiro contato restaura a faixa sem abrir o painel de acessos.
  function despertarAba() {
    if (transicao.current) {
      if (movimentoDaAba === "recolhendo") despertarPendente.current = true;
      return;
    }
    if (movimentoDaAba === "recolhendo") {
      setMovimentoDaAba("despertando");
      return;
    }
    if (!abaEmRepouso) return;
    setMovimentoDaAba("despertando");
    void alternar(false);
  }

  useEffect(() => {
    expandidaAtual.current = conversaAberta;
    if (conversaAberta) setRespostaNova(false);
    if (expandida) {
      const painel = painelDaIlha.current;
      if (painel && !painel.contains(document.activeElement)) painel.focus({ preventScroll: true });
    }
  }, [expandida, conversaAberta]);

  useEffect(() => {
    atualizarCofre();
    if (!isTauri()) return;
    const escutas = [
      listen<string | null>("ilha-abrir", ({ payload }) => { setPedido(payload); void alternar(true, true); }),
      listen("ilha-recolher", () => { setMovimentoDaAba(null); void alternar(false); }),
      listen("cofre-alterado", () => atualizarCofre()),
    ];
    return () => { escutas.forEach(p => { void p.then(parar => parar()).catch(() => {}); }); };
  }, [alternar, atualizarCofre]);

  // Abre o cofre ou uma seção na janela principal antes de recolher a ilha.
  function abrirNoAplicativo(secao?: SecaoDaJanelaPrincipal) {
    void abrirJanelaPrincipal(secao).then(() => alternar(false)).catch(e => setErro(String(e)));
  }

  return (
    <>
    {recorteNativo && <div className="ilha-fundo-do-recorte" aria-hidden="true" />}
    <main ref={superficieDaIlha} className={`ilha ${expandida ? (conversaAberta ? "ilha-expandida ilha-conversa-aberta" : "ilha-expandida") : "ilha-recolhida"}${abaEmRepouso ? " ilha-repouso" : ""}${movimentoDaAba ? ` ilha-${movimentoDaAba}` : ""}`}
      onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); setMovimentoDaAba(null); void alternar(false); } }}>
      <div className="ilha-posicao-do-mascote" aria-hidden="true">
        <MascoteDaIlha acompanharGeometria aoConcluirRepouso={!ocupado && !respostaNova ? recolherParaRepouso : undefined} />
      </div>
      <button ref={botaoAbrir} type="button" className="ilha-pilula" inert={expandida}
        aria-label={ocupado ? "Abrir ilha — agente respondendo" : respostaNova ? "Abrir ilha — resposta pronta" : "Abrir ilha do Segundo Cérebro"}
        aria-expanded={expandida} aria-controls="ilha-painel" onClick={() => { void alternar(true); }}
        onPointerEnter={despertarAba} onFocus={despertarAba}>
        <span>{ocupado ? "Pensando…" : respostaNova ? "Resposta pronta" : "Segundo Cérebro"}</span>
        <span className="ilha-estado" aria-hidden="true">
          <span className={`ilha-sinal${ocupado ? " ilha-sinal-ocupado" : respostaNova ? " ilha-sinal-nova" : ""}`} />
          <ChevronDown size={14} />
        </span>
      </button>
      <div ref={painelDaIlha} id="ilha-painel" className="ilha-painel" inert={!expandida} tabIndex={-1}>
        <header className="ilha-cabecalho">
          <nav className="ilha-secoes" aria-label="Seções da ilha">
            <button type="button" aria-pressed={!conversaAberta} onClick={() => { if (conversaAberta) void alternar(true); }}>
              <LayoutGrid size={14} aria-hidden="true" /> Painel
            </button>
            <button type="button" aria-pressed={conversaAberta} onClick={() => { if (!conversaAberta) void alternar(true, true); }}>
              <MessageCircle size={14} aria-hidden="true" /> Conversa
              {(ocupado || respostaNova) && <span className={`ilha-sinal ${ocupado ? "ilha-sinal-ocupado" : "ilha-sinal-nova"}`} role="img" aria-label={ocupado ? "Respondendo" : "Resposta pronta"} />}
            </button>
          </nav>
          <button type="button" className="ilha-icone" onClick={() => abrirNoAplicativo("configuracoes")} title="Configurações do aplicativo" aria-label="Configurações"><Settings size={16} aria-hidden="true" /></button>
          <button type="button" className="ilha-icone" onClick={() => void alternar(false)} title="Recolher · Esc" aria-label="Recolher ilha"><ChevronUp size={18} aria-hidden="true" /></button>
        </header>
        <div className="ilha-acessos" hidden={conversaAberta}>
          <ResumoDaIlha cofre={cofre} visivel={expandida && !conversaAberta} carregando={carregando} aoAbrir={abrirNoAplicativo} />
          {erro && <p role="alert" className="ilha-erro">{erro}</p>}
        </div>
        <div className="ilha-corpo-conversa" hidden={!conversaAberta}>
        {erro && <p role="alert" className="ilha-erro">{erro}</p>}
        {cofre ? <ChatDaIlha key={cofre} cofre={cofre} expandida={conversaAberta} pedido={pedido} consumirPedido={() => setPedido(null)} aoOcupar={aoOcuparChat} /> :
          <div className="ilha-sem-cofre"><h2>{carregando ? "Abrindo seu cofre…" : "Vamos começar?"}</h2>
            <p>Escolha seu cofre para conversar sobre suas notas, tarefas e ideias.</p>
            <button className="botao botao-primario" onClick={() => abrirNoAplicativo()}>Escolher cofre <ArrowUpRight size={16} /></button>
          </div>}
        <footer className="ilha-rodape"><span>{cofre ? cofre.split(/[\\/]/).filter(Boolean).pop() : "Seu espaço pessoal"}</span>
          <button className="ilha-sair" onClick={() => void encerrarAplicativo().catch(e => setErro(String(e)))} title="Encerrar aplicativo"><Power size={12} /> Sair</button>
        </footer>
        </div>
      </div>
    </main>
    </>
  );
}

function ChatDaIlha({ cofre, expandida, pedido, consumirPedido, aoOcupar }: {
  cofre: string; expandida: boolean; pedido: string | null; consumirPedido: () => void; aoOcupar: (valor: boolean) => void;
}) {
  const agente = useAgente();
  const [opcoes, setOpcoes] = useState(false);
  const conversa = useRef<HTMLDivElement>(null);
  const acompanhar = useRef(true);
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => { aoOcupar(agente.enviando); }, [agente.enviando, aoOcupar]);
  useEffect(() => {
    if (expandida && !agente.enviando) raiz.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }, [expandida, agente.enviando, agente.estadoDoProvedor?.instalado]);
  useEffect(() => {
    if (acompanhar.current && conversa.current) conversa.current.scrollTop = conversa.current.scrollHeight;
  }, [agente.mensagens, agente.respostaParcial, expandida]);
  const pronto = agente.estadoDoProvedor?.instalado === true;

  return <div className="ilha-chat" ref={raiz}>
    <div className="ilha-contexto"><span><span className={`ilha-sinal${agente.enviando ? " ilha-sinal-ocupado" : ""}`} />{agente.estadoDoProvedor?.nome ?? "Conectando…"}</span>
      <button className="ilha-opcoes-botao" onClick={() => setOpcoes(!opcoes)} aria-expanded={opcoes}>{opcoes ? <X size={14} /> : <Settings2 size={14} />} {opcoes ? "Voltar à conversa" : "Opções"}</button>
    </div>
    {agente.mensagemDeErro && <p className="ilha-erro" role="alert">{agente.mensagemDeErro}</p>}
    {agente.estadoDoProvedor && !pronto && <p className="ilha-erro" role="alert">{agente.estadoDoProvedor.nome} não foi encontrado. Escolha outro provedor em Opções.</p>}
    {agente.aquecimento?.situacao === "falhou" && <div className="ilha-aviso">Não consegui preparar a saudação. Você pode enviar uma mensagem.<button onClick={() => void agente.tentarDeNovoAquecimento()}>Tentar novamente</button></div>}
    <div className="ilha-opcoes" hidden={!opcoes}>
      <label htmlFor="ilha-provedor">Conversar com</label>
      <select id="ilha-provedor" value={agente.estadoDoProvedor?.id ?? "opencode"} disabled={agente.enviando} onChange={e => void agente.trocarProvedor(e.target.value)}>
        <option value="opencode">OpenCode</option><option value="codex">Codex</option><option value="claude">Claude Code</option><option value="antigravity">Antigravity</option><option value="ollama">Ollama · somente conversa</option>
      </select>
      <h2>Ações no cofre</h2><HistoricoDoAgente registros={agente.historico} bloqueado={agente.enviando} aoDesfazer={agente.desfazerPedido} />
    </div>
    <div className="ilha-conversa" ref={conversa} hidden={opcoes} onScroll={() => { const el = conversa.current; if (el) acompanhar.current = el.scrollHeight - el.scrollTop - el.clientHeight < 70; }}>
      {agente.mensagens.length === 0 && !agente.enviando ? <div className="ilha-boas-vindas"><h2>O que está na sua cabeça?</h2><p>Guarde uma ideia, organize o dia<br />ou encontre algo no seu cofre.</p></div> :
        <ConversaDoAgente mensagens={agente.mensagens} enviando={agente.enviando} respostaParcial={agente.respostaParcial} passos={agente.passos} aprovacoesPendentes={agente.aprovacoesPendentes} aoResponderAprovacao={agente.responderAprovacao} aoAprovarPlano={agente.aprovarPlano} />}
    </div>
    <div className="ilha-compositor" hidden={opcoes}>
      <FormularioDoPedido cofre={cofre} desativado={agente.enviando || !pronto} aoEnviar={texto => { acompanhar.current = true; void agente.enviarPedido(texto); }} pedidoInicial={pedido} aoConsumirPedidoInicial={consumirPedido} modo={agente.modoDoPedido} aoMudarModo={agente.definirModoDoPedido} compacto />
      <span className="ilha-dica">Enter envia <span aria-hidden="true">·</span> Shift + Enter quebra a linha</span>
    </div>
  </div>;
}
