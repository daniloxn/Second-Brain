// Barra lateral à esquerda: marca, espaço (nome do cofre), seções, cartão do agente e perfil.
// Só escolhe a seção ativa; não sabe o que cada seção mostra.

import { Bot, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { SECOES_DO_MENU, type IdDaSecao } from "./secoes";
import { NOME_NA_SAUDACAO } from "../visaogeral/regrasDaVisaoGeral";

interface Props {
  idDaSecaoAtiva: IdDaSecao;
  nomeDoCofre: string;
  aoEscolherSecao: (idEscolhido: IdDaSecao) => void;
  recolhida: boolean;
  aoAlternarRecolhimento: () => void;
}

export function BarraLateral({ idDaSecaoAtiva, nomeDoCofre, aoEscolherSecao, recolhida, aoAlternarRecolhimento }: Props) {
  return (
    <nav className="barra-lateral" aria-label="Seções">
      <div className="barra-lateral-topo">
        <span className="barra-lateral-marca">Segundo Cérebro</span>
        <button
          type="button"
          className="barra-lateral-recolher"
          aria-label={recolhida ? "Expandir barra lateral" : "Recolher barra lateral"}
          title={recolhida ? "Expandir barra lateral" : "Recolher barra lateral"}
          aria-expanded={!recolhida}
          onClick={aoAlternarRecolhimento}
        >
          {recolhida ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
        </button>
      </div>

      <button type="button" className="barra-lateral-espaco" title="Trocar de cofre em Configurações" onClick={() => aoEscolherSecao("configuracoes")}>
        <span className="barra-lateral-espaco-inicial" aria-hidden="true">{nomeDoCofre.charAt(0).toUpperCase()}</span>
        <span className="barra-lateral-espaco-nome">{nomeDoCofre}</span>
      </button>

      <span className="barra-lateral-titulo">Seu espaço</span>
      <ul className="barra-lateral-lista">
        {SECOES_DO_MENU.map((secao) => (
          <li key={secao.id}>
            <button
              type="button"
              className="barra-lateral-item"
              aria-label={secao.titulo}
              aria-current={secao.id === idDaSecaoAtiva ? "page" : undefined}
              title={secao.titulo}
              onClick={() => aoEscolherSecao(secao.id)}
            >
              <secao.icone size={17} aria-hidden="true" />
              <span className="barra-lateral-nome">{secao.titulo}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="barra-lateral-espacador" />

      <button type="button" className="barra-lateral-agente" onClick={() => aoEscolherSecao("agente")}>
        <strong>
          <Bot size={13} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 6 }} />
          Seu agente
        </strong>
        <small>Abra a ilha para escolher um agente ou iniciar uma tarefa.</small>
      </button>

      <div className="barra-lateral-perfil">
        <span className="barra-lateral-avatar" aria-hidden="true">{NOME_NA_SAUDACAO.charAt(0)}</span>
        <div className="barra-lateral-perfil-texto">
          <strong>{NOME_NA_SAUDACAO}</strong>
          <small>Uso pessoal</small>
        </div>
      </div>
    </nav>
  );
}
