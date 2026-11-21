// Uma linha da lista de tarefas: caixa para concluir, título, prioridade, prazo e tags.

import { Check, Pencil, Trash2 } from "lucide-react";
import type { StatusDaTarefa, TarefaDoContrato } from "./contratoTarefas";
import { formatarPrazo, rotuloDaPrioridade } from "./formatacaoTarefas";

interface Props {
  tarefa: TarefaDoContrato;
  aoMudarStatus: (idDaTarefa: string, novoStatus: StatusDaTarefa) => void;
  aoEditar: (tarefa: TarefaDoContrato) => void;
  aoApagar: (tarefa: TarefaDoContrato) => void;
}

export function ItemDeTarefa({ tarefa, aoMudarStatus, aoEditar, aoApagar }: Props) {
  const estaConcluida = tarefa.status === "feita" || tarefa.status === "arquivada";
  const textoDoPrazo = formatarPrazo(tarefa.prazo);

  return (
    <li className={`item-tarefa item-tarefa-${tarefa.situacao}${estaConcluida ? " item-tarefa-concluida" : ""}`}>
      <button
        type="button"
        className="caixa-tarefa"
        role="checkbox"
        aria-checked={estaConcluida}
        aria-label={estaConcluida ? `Reabrir ${tarefa.titulo}` : `Marcar ${tarefa.titulo} como feita`}
        onClick={() => aoMudarStatus(tarefa.id, estaConcluida ? "aberta" : "feita")}
      >
        {estaConcluida && <Check size={10} strokeWidth={3.5} aria-hidden="true" />}
      </button>

      <div className="corpo-tarefa">
        <span className="titulo-tarefa">{tarefa.titulo}</span>
        <div className="detalhes-tarefa">
          <span className={`ponto-prioridade prioridade-${tarefa.prioridade}`} aria-hidden="true" />
          <span>{rotuloDaPrioridade(tarefa.prioridade)}</span>
          {tarefa.recorrencia === "diaria" && <span className="etiqueta-neutra">Todos os dias</span>}
          {tarefa.tags.map((tag) => (
            <span key={tag} className="etiqueta-neutra">{tag}</span>
          ))}
        </div>
      </div>

      {textoDoPrazo && <span className="prazo-tarefa">{textoDoPrazo}</span>}

      <div className="acoes-tarefa">
        <button type="button" className="botao-icone-tarefa" aria-label={`Editar ${tarefa.titulo}`} title="Editar tarefa" onClick={() => aoEditar(tarefa)}>
          <Pencil size={14} aria-hidden="true" />
        </button>
        <button type="button" className="botao-icone-tarefa botao-apagar-tarefa" aria-label={`Apagar ${tarefa.titulo}`} title="Apagar tarefa" onClick={() => aoApagar(tarefa)}>
          <Trash2 size={14} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}
