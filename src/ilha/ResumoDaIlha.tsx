// Carrega os indicadores do Painel usando as mesmas fontes da Visão geral.
import { useEffect, useState } from "react";
import { listarNotas } from "../notas/chamadasNotas";
import { listarProjetos } from "../projetos/chamadasProjetos";
import { listarTarefasDoCofre } from "../tarefas/contratoTarefas";
import { tarefasDoFocoDeHoje } from "../visaogeral/regrasDaVisaoGeral";
import { ResumoEmNumeros } from "../visaogeral/ResumoEmNumeros";
import type { SecaoDaJanelaPrincipal } from "./chamadasIlha";

interface ResumoDoCofre {
  feitasHoje: number;
  totalHoje: number;
  quantasAtrasadas: number;
  quantosProjetos: number;
  quantasNotas: number;
}

// Atualiza os cartões ao abrir o Painel e descarta leituras do cofre anterior.
export function ResumoDaIlha({ cofre, visivel, carregando, aoAbrir }: {
  cofre: string | null;
  visivel: boolean;
  carregando: boolean;
  aoAbrir: (secao?: SecaoDaJanelaPrincipal) => void;
}) {
  const [leitura, setLeitura] = useState<{ cofre: string; resumo: ResumoDoCofre | null } | null>(null);
  useEffect(() => {
    if (!cofre || !visivel) return;
    let vigente = true;
    void Promise.all([listarTarefasDoCofre(), listarProjetos(), listarNotas()]).then(([tarefas, projetos, notas]) => {
      if (!vigente) return;
      const tarefasDeHoje = tarefasDoFocoDeHoje(tarefas);
      setLeitura({ cofre, resumo: {
        feitasHoje: tarefasDeHoje.filter(tarefa => tarefa.status === "feita").length,
        totalHoje: tarefasDeHoje.length,
        quantasAtrasadas: tarefas.filter(tarefa => tarefa.situacao === "atrasada" && tarefa.status !== "feita" && tarefa.status !== "arquivada").length,
        quantosProjetos: projetos.length,
        quantasNotas: notas.length,
      } });
    }).catch(() => { if (vigente) setLeitura({ cofre, resumo: null }); });
    return () => { vigente = false; };
  }, [cofre, visivel]);

  if (carregando || (cofre && leitura?.cofre !== cofre)) return <p className="ilha-resumo-estado" role="status">Carregando resumo…</p>;
  if (!cofre) return <button className="ilha-resumo-estado ilha-escolher-cofre" type="button" onClick={() => aoAbrir()}>Abrir cofre</button>;
  if (!leitura?.resumo) return <p className="ilha-resumo-estado" role="alert">Não foi possível carregar o resumo do cofre.</p>;
  return <ResumoEmNumeros {...leitura.resumo} aoAbrirSecao={aoAbrir} />;
}
