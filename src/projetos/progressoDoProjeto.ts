// Regra de progresso de um projeto: tarefas feitas sobre o total das tarefas ligadas a ele.
// Função pura, usada pela Visão geral e pela tela de projetos.

import type { TarefaDoContrato } from "../tarefas/contratoTarefas";
import type { ProjetoDoCofre } from "./contratoProjetos";

/** Progresso de um projeto: tarefas feitas sobre o total das tarefas ligadas a ele. */
export interface ProgressoDoProjeto {
  feitas: number;
  total: number;
}

/**
 * Uma tarefa pertence ao projeto quando tem uma tag com o nome do projeto ou a origem
 * igual a ele (sem diferenciar maiúsculas). Arquivadas não entram na conta.
 * Sem tarefas ligadas, devolve null: a tela não inventa uma barra.
 */
export function progressoDoProjeto(projeto: ProjetoDoCofre, tarefas: TarefaDoContrato[]): ProgressoDoProjeto | null {
  const nomeNormalizado = projeto.nome.trim().toLowerCase();
  const ligadas = tarefas.filter(
    (tarefa) =>
      tarefa.status !== "arquivada" &&
      (tarefa.origem.trim().toLowerCase() === nomeNormalizado || tarefa.tags.some((tag) => tag.trim().toLowerCase() === nomeNormalizado)),
  );
  if (ligadas.length === 0) return null;
  return { feitas: ligadas.filter((tarefa) => tarefa.status === "feita").length, total: ligadas.length };
}
