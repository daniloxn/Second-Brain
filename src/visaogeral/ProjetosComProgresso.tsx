// Painel "Projetos": cada projeto do cofre com uma barra de progresso das tarefas ligadas a ele.
// Não busca dados: recebe projetos e tarefas prontos e usa as regras da Visão geral.

import { Folder } from "lucide-react";
import type { ProjetoDoCofre } from "../projetos/contratoProjetos";
import type { TarefaDoContrato } from "../tarefas/contratoTarefas";
import { progressoDoProjeto } from "../projetos/progressoDoProjeto";

/** Quantos projetos aparecem no painel; os outros ficam na seção Projetos. */
const MAXIMO_DE_PROJETOS_NO_PAINEL = 4;

interface Props {
  projetos: ProjetoDoCofre[];
  tarefas: TarefaDoContrato[];
  aoAbrirProjetos: () => void;
}

export function ProjetosComProgresso({ projetos, tarefas, aoAbrirProjetos }: Props) {
  const projetosMostrados = projetos.slice(0, MAXIMO_DE_PROJETOS_NO_PAINEL);

  return (
    <section className="painel" aria-labelledby="titulo-projetos-da-visao-geral">
      <div className="painel-topo">
        <h2 id="titulo-projetos-da-visao-geral">Projetos</h2>
        <button type="button" className="painel-link" onClick={aoAbrirProjetos}>Ver projetos →</button>
      </div>

      {projetos.length === 0 ? (
        <p className="painel-vazio">Nenhum projeto ainda. Crie o primeiro na seção Projetos.</p>
      ) : (
        projetosMostrados.map((projeto) => {
          const progresso = progressoDoProjeto(projeto, tarefas);
          const porcentagem = progresso ? Math.round((progresso.feitas / progresso.total) * 100) : 0;
          return (
            <div key={projeto.caminhoRelativo} className="projeto-linha">
              <span className="projeto-icone"><Folder size={17} aria-hidden="true" /></span>
              <div className="projeto-corpo">
                <strong>{projeto.nome}</strong>
                <small>{progresso ? `${progresso.feitas} de ${progresso.total} tarefas` : "Sem tarefas ligadas"}</small>
              </div>
              {progresso && (
                <div
                  className="projeto-progresso"
                  role="progressbar"
                  aria-label={`Progresso de ${projeto.nome}`}
                  aria-valuenow={porcentagem}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <i style={{ width: `${porcentagem}%` }} />
                </div>
              )}
            </div>
          );
        })
      )}

      <div className="projeto-rodape">
        <span>{projetos.length <= MAXIMO_DE_PROJETOS_NO_PAINEL ? `${projetos.length} ${projetos.length === 1 ? "projeto" : "projetos"}` : `${projetosMostrados.length} de ${projetos.length} projetos`}</span>
        <button type="button" className="painel-link" onClick={aoAbrirProjetos}>＋ Novo projeto</button>
      </div>
    </section>
  );
}
