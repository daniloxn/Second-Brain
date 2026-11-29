// Chamadas e contratos para a tela de alterações/atividade do cofre.

import { invoke } from "@tauri-apps/api/core";

export interface ContadoresDeAtividade {
  criadas: number;
  editadas: number;
  apagadas: number;
  total: number;
}

export interface RegistroDeAlteracao {
  id: string;
  dataHoraMs: number;
  tipo: "criada" | "editada" | "apagada" | "renomeada" | "movida" | string;
  caminho: string;
  nomeDaNota: string;
  autor: string;
  origem: "app" | "externo" | string;
  detalhe: string | null;
}

export interface DiaDeAtividade {
  dia: string;
  rotulo: string;
  criadas: number;
  editadas: number;
  apagadas: number;
}

export interface ResumoDeAtividade {
  totais: ContadoresDeAtividade;
  ultimosDias: DiaDeAtividade[];
  recentes: RegistroDeAlteracao[];
}

/** Obtém os totais, a série dos últimos 7 dias e o histórico recente de alterações do cofre aberto. */
export const resumoDeAtividade = () => invoke<ResumoDeAtividade>("resumo_de_atividade");
