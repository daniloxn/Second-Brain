// Regras de apresentação da Visão geral: saudação, data por extenso, escolha das tarefas
// de foco e progresso de cada projeto. Funções puras, sem componente nem backend.

import type { TarefaDoContrato } from "../tarefas/contratoTarefas";

/** Nome usado na saudação. O app é de uso pessoal e ainda não tem campo de nome nas configurações. */
export const NOME_NA_SAUDACAO = "Dan";

const DIAS_DA_SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Bom dia até 11h59, boa tarde até 17h59, boa noite depois. */
export function saudacaoDoPeriodo(agora: Date): string {
  const hora = agora.getHours();
  if (hora < 12) return "Bom dia";
  if (hora < 18) return "Boa tarde";
  return "Boa noite";
}

/** Ex.: "quinta-feira, 19 de novembro". */
export function dataPorExtenso(agora: Date): string {
  return `${DIAS_DA_SEMANA[agora.getDay()]}, ${agora.getDate()} de ${MESES[agora.getMonth()]}`;
}

/** Tarefa que ainda pede ação: aberta ou em andamento. */
function estaPendente(tarefa: TarefaDoContrato): boolean {
  return tarefa.status === "aberta" || tarefa.status === "fazendo";
}

/**
 * Tarefas do foco de hoje: as atrasadas e as de hoje, pendentes ou já concluídas hoje.
 * Atrasadas vêm primeiro; a ordem dentro de cada grupo é a que o backend mandou.
 */
export function tarefasDoFocoDeHoje(tarefas: TarefaDoContrato[]): TarefaDoContrato[] {
  const atrasadas = tarefas.filter((tarefa) => tarefa.situacao === "atrasada" && estaPendente(tarefa));
  const deHoje = tarefas.filter((tarefa) => tarefa.situacao === "hoje" || (tarefa.situacao === "concluida" && tarefa.prazo?.slice(0, 10) === dataDeHojeIso()));
  return [...atrasadas, ...deHoje];
}

/** Tarefas abertas ou em andamento sem prazo: o que a captura rápida cria. Ficam fora do foco de hoje. */
export function tarefasSemPrazoPendentes(tarefas: TarefaDoContrato[]): TarefaDoContrato[] {
  return tarefas.filter((tarefa) => tarefa.situacao === "sem_prazo" && estaPendente(tarefa));
}

/** Data de hoje no formato "AAAA-MM-DD", no fuso do computador. */
export function dataDeHojeIso(): string {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

/** Etiqueta mostrada na linha da tarefa: primeira tag, ou a origem quando não vem da própria Visão geral. */
export function etiquetaDaTarefa(tarefa: TarefaDoContrato): string {
  if (tarefa.tags.length > 0) return tarefa.tags[0];
  return tarefa.origem && tarefa.origem !== "visao-geral" ? tarefa.origem : "";
}

/** Palavra que acompanha a etiqueta: "Atrasada", "Concluída" ou "Hoje". */
export function momentoDaTarefa(tarefa: TarefaDoContrato): string {
  if (tarefa.situacao === "atrasada") return "Atrasada";
  if (tarefa.status === "feita") return "Concluída";
  return "Hoje";
}
