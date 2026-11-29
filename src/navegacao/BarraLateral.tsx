// Trilho de navegação do cofre. Oferece só notas, grafo e configurações.
// Não guarda estado do editor ou da árvore de arquivos.
import { SECOES_DO_MENU, type IdDaSecao } from "./secoes";
interface Props {
  idDaSecaoAtiva: IdDaSecao;
  nomeDoCofre: string;
  aoEscolherSecao: (idEscolhido: IdDaSecao) => void;
}
/** Mostra o nome do cofre e as três áreas da aplicação. */
export function BarraLateral({ idDaSecaoAtiva, nomeDoCofre, aoEscolherSecao }: Props) {
  return <nav className="barra-lateral barra-lateral-notas" aria-label="Seções">
    <div className="barra-lateral-topo"><span className="barra-lateral-marca" title="Segundo Cérebro">SC</span></div>
    <div className="barra-lateral-cofre" title={nomeDoCofre}>{nomeDoCofre.charAt(0).toUpperCase()}</div>
    <ul className="barra-lateral-lista">{SECOES_DO_MENU.map((secao) => <li key={secao.id}>
      <button type="button" className="barra-lateral-item" aria-label={secao.titulo} aria-current={secao.id === idDaSecaoAtiva ? "page" : undefined} title={secao.titulo} onClick={() => aoEscolherSecao(secao.id)}><secao.icone size={19} aria-hidden="true" /></button>
    </li>)}</ul>
  </nav>;
}
