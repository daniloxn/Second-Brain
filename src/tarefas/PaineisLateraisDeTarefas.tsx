// Coluna da direita da tela de tarefas: próximos prazos e tarefas pendentes por tag.
// Recebe a lista pronta; não muda nada, só mostra.

import type { TarefaDoContrato } from "./contratoTarefas";
import { contagemPendentesPorTag, formatarPrazo, proximosPrazos } from "./formatacaoTarefas";

/** Quantos prazos e quantas tags aparecem na coluna. */
const MAXIMO_DE_PRAZOS = 5;
const MAXIMO_DE_TAGS = 6;

interface Props {
  tarefas: TarefaDoContrato[];
}

export function PaineisLateraisDeTarefas({ tarefas }: Props) {
  const prazos = proximosPrazos(tarefas, MAXIMO_DE_PRAZOS);
  const tags = contagemPendentesPorTag(tarefas).slice(0, MAXIMO_DE_TAGS);

  return (
    <aside className="tarefas-lateral">
      <section className="painel">
        <div className="painel-topo"><h3>Próximos prazos</h3></div>
        {prazos.length === 0 ? (
          <p className="painel-vazio">Nenhuma tarefa pendente com prazo.</p>
        ) : (
          prazos.map((tarefa) => {
            const [dia, mes] = formatarPrazo(tarefa.prazo).split("·")[0].trim().split(" ");
            return (
              <div key={tarefa.id} className="prazo-linha">
                <span className="prazo-data">{dia}<b>{mes}</b></span>
                <span className="prazo-corpo">
                  <strong>{tarefa.titulo}</strong>
                  <small>{tarefa.situacao === "atrasada" ? "Atrasada" : tarefa.prazo?.includes(" ") ? tarefa.prazo.split(" ")[1] : "Dia todo"}</small>
                </span>
              </div>
            );
          })
        )}
      </section>

      <section className="painel">
        <div className="painel-topo"><h3>Pendentes por tag</h3></div>
        {tags.length === 0 ? (
          <p className="painel-vazio">Use tags nas tarefas para agrupá-las aqui.</p>
        ) : (
          tags.map((item) => (
            <div key={item.tag} className="tag-linha">
              <span className="tag-quadrado" aria-hidden="true" />
              {item.tag}
              <span className="tag-quantidade">{item.quantidade}</span>
            </div>
          ))
        )}
      </section>
    </aside>
  );
}
