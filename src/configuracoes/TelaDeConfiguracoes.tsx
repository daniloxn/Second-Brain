// Tela de configurações: uma busca no topo filtra as opções pelo título e pelas palavras-chave.
// Reúne o cofre (atualizar, trocar, mostrar pastas), o provedor do agente e os atalhos globais.

import { useEffect, useState } from "react";
import { PROVEDORES_DO_AGENTE, useProvedorDoAgente } from "../agente/useProvedorDoAgente";
import { CabecalhoDaPagina } from "../navegacao/CabecalhoDaPagina";
import { CampoDeAtalho } from "./CampoDeAtalho";
import { atalhosDoApp, definirAtalho } from "./chamadasConfiguracoes";
import type { AcaoDeAtalho, AtalhosDoApp } from "./contratoConfiguracoes";
import { opcaoCombinaComABusca } from "./regrasDeConfiguracao";

interface Props {
  caminhoDoCofre: string;
  arvoreVisivel: boolean;
  aoAlternarArvore: () => void;
  aoAtualizar: () => void;
  aoTrocarCofre: () => void;
}

export function TelaDeConfiguracoes({ caminhoDoCofre, arvoreVisivel, aoAlternarArvore, aoAtualizar, aoTrocarCofre }: Props) {
  const [termo, setTermo] = useState("");
  const [atalhos, setAtalhos] = useState<AtalhosDoApp | null>(null);
  const { idDoProvedor: provedor, erroDoProvedor, escolherProvedor } = useProvedorDoAgente();
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    atalhosDoApp().then(setAtalhos).catch((falha) => setErro(String(falha)));
  }, []);

  /** Troca uma combinação de atalho. Quando o backend recusa, a exceção sobe para o campo mostrar. */
  async function trocarAtalho(acao: AcaoDeAtalho, combinacao: string) {
    setAtalhos(await definirAtalho(acao, combinacao));
  }

  const opcoes = [
    {
      id: "cofre",
      titulo: "Cofre",
      palavrasChave: "cofre pasta trocar atualizar recarregar caminho",
      controle: (
        <>
          <span className="suave configuracoes-caminho" title={caminhoDoCofre}>{caminhoDoCofre}</span>
          <div className="configuracoes-botoes">
            <button type="button" className="botao" onClick={aoAtualizar}>Atualizar dados</button>
            <button type="button" className="botao" onClick={aoTrocarCofre}>Trocar cofre</button>
          </div>
        </>
      ),
    },
    {
      id: "arvore-de-pastas",
      titulo: "Árvore de pastas",
      palavrasChave: "pastas arvore explorador arquivos lateral mostrar ocultar",
      controle: (
        <button type="button" className="botao configuracoes-botao-unico" aria-pressed={arvoreVisivel} onClick={aoAlternarArvore}>
          {arvoreVisivel ? "Ocultar árvore de pastas" : "Mostrar árvore de pastas"}
        </button>
      ),
    },
    {
      id: "provedor-do-agente",
      titulo: "Provedor do agente",
      palavrasChave: "codex claude code opencode ollama modelo ia conversa",
      controle: (
        <select aria-label="Provedor do agente" value={provedor} onChange={(evento) => void escolherProvedor(evento.target.value)}>
          {PROVEDORES_DO_AGENTE.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
        </select>
      ),
    },
    {
      id: "atalho-da-ilha",
      titulo: "Atalho para abrir o chat",
      palavrasChave: "ilha atalho teclado global abrir conversa",
      controle: atalhos && (
        <CampoDeAtalho rotulo="Abrir o chat" combinacao={atalhos.abrirIlha} aoDefinir={(nova) => trocarAtalho("abrirIlha", nova)} />
      ),
    },
    {
      id: "atalho-da-janela",
      titulo: "Atalho para abrir a janela principal",
      palavrasChave: "janela principal cofre atalho teclado global",
      controle: atalhos && (
        <CampoDeAtalho rotulo="Abrir a janela" combinacao={atalhos.abrirJanelaPrincipal} aoDefinir={(nova) => trocarAtalho("abrirJanelaPrincipal", nova)} />
      ),
    },
  ];
  const opcoesVisiveis = opcoes.filter((opcao) => opcaoCombinaComABusca(`${opcao.titulo} ${opcao.palavrasChave}`, termo));

  return (
    <section className="pagina configuracoes" aria-label="Configurações">
      <CabecalhoDaPagina rotulo="Do seu jeito" titulo="Configurações" descricao="Cofre, agente e atalhos do teclado." />
      <label className="configuracoes-busca">
        <span className="sr-only">Buscar nas configurações</span>
        <input
          type="search"
          placeholder="Buscar nas configurações"
          value={termo}
          onChange={(evento) => setTermo(evento.target.value)}
        />
      </label>
      {(erro ?? erroDoProvedor) && <p role="alert" className="erro">{erro ?? erroDoProvedor}</p>}
      {opcoesVisiveis.length === 0 ? (
        <p className="suave">Nenhuma configuração encontrada para "{termo}".</p>
      ) : (
        <ul className="configuracoes-lista">
          {opcoesVisiveis.map((opcao) => (
            <li key={opcao.id} className="configuracoes-opcao">
              <h2>{opcao.titulo}</h2>
              {opcao.controle}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
