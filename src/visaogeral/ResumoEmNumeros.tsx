// Três cartões de número no topo da Visão geral: tarefas de hoje, projetos e notas.
// Recebe os números prontos; não calcula nada.

import { CheckSquare, FileText, Folder } from "lucide-react";
import { CartoesDeNumero } from "../navegacao/CartoesDeNumero";

interface Props {
  feitasHoje: number;
  totalHoje: number;
  quantasAtrasadas: number;
  quantosProjetos: number;
  quantasNotas: number;
  aoAbrirSecao?: (secao: "tarefas" | "projetos" | "notas") => void;
}

export function ResumoEmNumeros({ feitasHoje, totalHoje, quantasAtrasadas, quantosProjetos, quantasNotas, aoAbrirSecao }: Props) {
  const notaDasTarefas =
    totalHoje === 0
      ? "nada marcado para hoje"
      : `${feitasHoje} concluída${feitasHoje === 1 ? "" : "s"}${quantasAtrasadas > 0 ? ` · ${quantasAtrasadas} atrasada${quantasAtrasadas === 1 ? "" : "s"}` : ""}`;

  return <CartoesDeNumero cartoes={[
    { rotulo: "Tarefas de hoje", valor: feitasHoje, complemento: `/ ${totalHoje}`, nota: notaDasTarefas, icone: CheckSquare,
      aoAbrir: aoAbrirSecao && (() => aoAbrirSecao("tarefas")) },
    { rotulo: "Projetos", valor: quantosProjetos, nota: "no seu cofre", icone: Folder,
      aoAbrir: aoAbrirSecao && (() => aoAbrirSecao("projetos")) },
    { rotulo: "Notas", valor: quantasNotas, nota: "no seu cofre", icone: FileText,
      aoAbrir: aoAbrirSecao && (() => aoAbrirSecao("notas")) },
  ]} />;
}
