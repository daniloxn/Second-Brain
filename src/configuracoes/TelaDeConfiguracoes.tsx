// Preferências do cofre local. Oferece atualização e troca de pasta.
// Não configura provedores de agentes nem outros módulos removidos.
import { CabecalhoDaPagina } from "../navegacao/CabecalhoDaPagina";
interface Props { caminhoDoCofre: string; aoAtualizar: () => void; aoTrocarCofre: () => void }
/** Mostra o caminho do cofre e ações de manutenção das notas. */
export function TelaDeConfiguracoes({ caminhoDoCofre, aoAtualizar, aoTrocarCofre }: Props) {
  return <section className="pagina configuracoes" aria-label="Configurações">
    <CabecalhoDaPagina rotulo="Seu cofre" titulo="Configurações" descricao="Notas Markdown em uma pasta local." />
    <div className="configuracoes-opcao">
      <h2>Pasta do cofre</h2>
      <p className="suave configuracoes-caminho" title={caminhoDoCofre}>{caminhoDoCofre}</p>
      <div className="configuracoes-botoes">
        <button type="button" className="botao" onClick={aoAtualizar}>Atualizar notas</button>
        <button type="button" className="botao" onClick={aoTrocarCofre}>Trocar cofre</button>
      </div>
    </div>
  </section>;
}
