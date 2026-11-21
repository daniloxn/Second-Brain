// Painel "Seu foco de hoje": tarefas atrasadas e do dia, com caixa para concluir.
// Não busca dados: recebe a lista pronta e avisa a tela quando uma tarefa muda de status.

import { Check } from "lucide-react";
import type { StatusDaTarefa, TarefaDoContrato } from "../tarefas/contratoTarefas";
import { formatarPrazo } from "../tarefas/formatacaoTarefas";
import { etiquetaDaTarefa, momentoDaTarefa } from "./regrasDaVisaoGeral";

interface Props {
  tarefasDoFoco: TarefaDoContrato[];
  aoMudarStatus: (idDaTarefa: string, novoStatus: StatusDaTarefa) => void;
  aoAbrirTarefas: () => void;
}

/** Hora da tarefa ("10:30") ou, quando atrasada, o dia do prazo. Vazio se não houver. */
function textoDoHorario(tarefa: TarefaDoContrato): string {
  const prazo = formatarPrazo(tarefa.prazo);
  if (tarefa.situacao === "atrasada") return prazo;
  return prazo.includes("·") ? prazo.split("·")[1].trim() : "";
}

export function FocoDeHoje({ tarefasDoFoco, aoMudarStatus, aoAbrirTarefas }: Props) {
  return (
    <section className="painel" aria-labelledby="titulo-foco-de-hoje">
      <div className="painel-topo">
        <h2 id="titulo-foco-de-hoje">Seu foco de hoje</h2>
        <button type="button" className="painel-link" onClick={aoAbrirTarefas}>Ver todas →</button>
      </div>

      {tarefasDoFoco.length === 0 ? (
        <p className="painel-vazio">Nada marcado para hoje. Crie uma tarefa com prazo de hoje e ela aparece aqui.</p>
      ) : (
        tarefasDoFoco.map((tarefa) => {
          const estaFeita = tarefa.status === "feita";
          const etiqueta = etiquetaDaTarefa(tarefa);
          const horario = textoDoHorario(tarefa);
          return (
            <div key={tarefa.id} className={`foco-linha${estaFeita ? " foco-linha-feita" : ""}`}>
              <button
                type="button"
                className="foco-caixa"
                role="checkbox"
                aria-checked={estaFeita}
                aria-label={estaFeita ? `Reabrir ${tarefa.titulo}` : `Marcar ${tarefa.titulo} como feita`}
                onClick={() => aoMudarStatus(tarefa.id, estaFeita ? "aberta" : "feita")}
              >
                {estaFeita && <Check size={10} strokeWidth={3.5} aria-hidden="true" />}
              </button>
              <div className="foco-corpo">
                <div className="foco-titulo">{tarefa.titulo}</div>
                <div className="foco-meta">
                  {etiqueta && <span className="foco-etiqueta">{etiqueta}</span>}
                  <span className={tarefa.situacao === "atrasada" ? "foco-atrasada" : undefined}>{momentoDaTarefa(tarefa)}</span>
                </div>
              </div>
              {horario && <span className="foco-horario">{horario}</span>}
            </div>
          );
        })
      )}
    </section>
  );
}
