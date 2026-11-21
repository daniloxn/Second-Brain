// Tela inicial do app: saudação, captura rápida, números, foco de hoje e projetos.
// Reaproveita o estado de tarefas e a leitura de projetos; não tem dados próprios.

import { useEffect, useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { useTarefas } from "../tarefas/useTarefas";
import { listarProjetos } from "../projetos/chamadasProjetos";
import type { ProjetoDoCofre } from "../projetos/contratoProjetos";
import type { IdDaSecao } from "../navegacao/secoes";
import { AtalhoParaOGrafo } from "./AtalhoParaOGrafo";
import { CaixaDeEntrada } from "./CaixaDeEntrada";
import { CapturaRapida } from "./CapturaRapida";
import { FocoDeHoje } from "./FocoDeHoje";
import { ProjetosComProgresso } from "./ProjetosComProgresso";
import { ResumoEmNumeros } from "./ResumoEmNumeros";
import { dataPorExtenso, NOME_NA_SAUDACAO, saudacaoDoPeriodo, tarefasDoFocoDeHoje, tarefasSemPrazoPendentes } from "./regrasDaVisaoGeral";

interface Props {
  quantasNotas: number;
  aoAbrirSecao: (idDaSecao: IdDaSecao) => void;
}

export function TelaDaVisaoGeral({ quantasNotas, aoAbrirSecao }: Props) {
  const { tarefas, mensagemDeErro, mudarStatusDaTarefa, criarTarefa } = useTarefas();
  const [projetos, setProjetos] = useState<ProjetoDoCofre[]>([]);
  const [erroDosProjetos, setErroDosProjetos] = useState<string | null>(null);
  const agora = useMemo(() => new Date(), []);

  useEffect(() => {
    let telaMontada = true;
    listarProjetos()
      .then((projetosLidos) => {
        if (telaMontada) setProjetos(projetosLidos);
      })
      .catch((erro) => {
        if (telaMontada) setErroDosProjetos(String(erro));
      });
    return () => {
      telaMontada = false;
    };
  }, []);

  const tarefasDoFoco = useMemo(() => tarefasDoFocoDeHoje(tarefas), [tarefas]);
  const tarefasSemPrazo = useMemo(() => tarefasSemPrazoPendentes(tarefas), [tarefas]);
  const quantasAtrasadas = tarefas.filter((tarefa) => tarefa.situacao === "atrasada" && tarefa.status !== "feita" && tarefa.status !== "arquivada").length;
  const mensagemDeErroVisivel = mensagemDeErro ?? erroDosProjetos;

  return (
    <div className="visao-geral">
      <section className="boas-vindas-geral">
        <div>
          <div className="boas-vindas-rotulo">Seu centro de comando</div>
          <h2>{saudacaoDoPeriodo(agora)}, {NOME_NA_SAUDACAO}.</h2>
          <p>Suas ideias, projetos e próximos passos — no mesmo lugar.</p>
        </div>
        <div className="data-do-dia">
          <CalendarDays size={15} aria-hidden="true" />
          {dataPorExtenso(agora)}
        </div>
      </section>

      {mensagemDeErroVisivel && <p role="alert" className="erro">{mensagemDeErroVisivel}</p>}

      <CapturaRapida aoCapturar={(titulo) => criarTarefa({ titulo, origem: "visao-geral" })} />

      <ResumoEmNumeros
        feitasHoje={tarefasDoFoco.filter((tarefa) => tarefa.status === "feita").length}
        totalHoje={tarefasDoFoco.length}
        quantasAtrasadas={quantasAtrasadas}
        quantosProjetos={projetos.length}
        quantasNotas={quantasNotas}
      />

      <div className="visao-geral-grade">
        <FocoDeHoje tarefasDoFoco={tarefasDoFoco} aoMudarStatus={mudarStatusDaTarefa} aoAbrirTarefas={() => aoAbrirSecao("tarefas")} />
        <div className="visao-geral-coluna">
          <CaixaDeEntrada tarefasSemPrazo={tarefasSemPrazo} aoMudarStatus={mudarStatusDaTarefa} aoAbrirTarefas={() => aoAbrirSecao("tarefas")} />
          <ProjetosComProgresso projetos={projetos} tarefas={tarefas} aoAbrirProjetos={() => aoAbrirSecao("projetos")} />
          <AtalhoParaOGrafo aoAbrirGrafo={() => aoAbrirSecao("grafo")} />
        </div>
      </div>
    </div>
  );
}
