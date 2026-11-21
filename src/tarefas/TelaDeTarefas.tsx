// Tela da seção Tarefas: resumo, filtros e lista agrupada por situação, com o formulário de nova tarefa.
// Os grupos e a ordem vêm prontos do backend; aqui só se organiza a exibição.

import { useState } from "react";
import { CalendarDays, CheckSquare, ListTodo, Plus } from "lucide-react";
import { BarraDeFiltros } from "../navegacao/BarraDeFiltros";
import { CabecalhoDaPagina } from "../navegacao/CabecalhoDaPagina";
import { CartoesDeNumero } from "../navegacao/CartoesDeNumero";
import { useTarefas } from "./useTarefas";
import { dataDeHojeIso } from "../visaogeral/regrasDaVisaoGeral";
import { agruparPorSituacao, tarefaCombinaComABusca, tarefaCombinaComOFiltro, type FiltroDeTarefas } from "./formatacaoTarefas";
import { PaineisLateraisDeTarefas } from "./PaineisLateraisDeTarefas";
import { ItemDeTarefa } from "./ItemDeTarefa";
import { FormularioNovaTarefa } from "./FormularioNovaTarefa";
import type { NovaTarefaParaCriar, TarefaDoContrato } from "./contratoTarefas";

export function TelaDeTarefas() {
  const { tarefas, estaCarregando, mensagemDeErro, criarTarefa, editarTarefa, apagarTarefa, mudarStatusDaTarefa } = useTarefas();
  const [estaCriandoTarefa, setEstaCriandoTarefa] = useState(false);
  const [tarefaEmEdicao, setTarefaEmEdicao] = useState<TarefaDoContrato | null>(null);
  const [filtroEscolhido, setFiltroEscolhido] = useState<FiltroDeTarefas>("todas");
  const [termoDeBusca, setTermoDeBusca] = useState("");

  /** Cria a tarefa e fecha o formulário. Erros sobem para o formulário. */
  async function criarEFechar(entrada: NovaTarefaParaCriar) {
    await criarTarefa(entrada);
    setEstaCriandoTarefa(false);
  }

  /** Salva a tarefa editada e fecha o formulário quando a gravação termina. */
  async function salvarEdicao(entrada: NovaTarefaParaCriar) {
    if (!tarefaEmEdicao) return;
    await editarTarefa(tarefaEmEdicao.id, entrada);
    setTarefaEmEdicao(null);
  }

  /** Confirma antes de apagar o arquivo da tarefa do cofre. */
  async function confirmarApagamento(tarefa: TarefaDoContrato) {
    if (!window.confirm(`Apagar a tarefa “${tarefa.titulo}”? Essa ação não pode ser desfeita.`)) return;
    const foiApagada = await apagarTarefa(tarefa.id);
    if (!foiApagada) return;
    if (tarefaEmEdicao?.id === tarefa.id) setTarefaEmEdicao(null);
  }

  const quantasEmAberto = tarefas.filter((tarefa) => tarefa.situacao !== "concluida").length;
  const quantasParaHoje = tarefas.filter((tarefa) => tarefaCombinaComOFiltro(tarefa, "hoje")).length;
  const quantasConcluidas = tarefas.filter((tarefa) => tarefa.situacao === "concluida").length;
  const tarefasDeHoje = tarefas.filter((tarefa) => tarefa.situacao === "hoje" || tarefa.situacao === "atrasada" || (tarefa.situacao === "concluida" && tarefa.prazo?.slice(0, 10) === dataDeHojeIso()));
  const totalDeHoje = tarefasDeHoje.length;
  const feitasHoje = tarefasDeHoje.filter((tarefa) => tarefa.status === "feita").length;
  const tarefasVisiveis = tarefas.filter((tarefa) => tarefaCombinaComOFiltro(tarefa, filtroEscolhido) && tarefaCombinaComABusca(tarefa, termoDeBusca));
  const gruposDeTarefas = agruparPorSituacao(tarefasVisiveis);

  return (
    <div className="pagina tela-tarefas">
      <CabecalhoDaPagina
        rotulo="Planos em movimento"
        titulo="Tarefas"
        descricao="Transforme intenções em próximos passos, no seu ritmo."
        acao={
          !estaCriandoTarefa && !tarefaEmEdicao && (
            <button type="button" className="botao-acao" onClick={() => setEstaCriandoTarefa(true)}>
              <Plus size={14} aria-hidden="true" />
              Nova tarefa
            </button>
          )
        }
      />

      <section className="progresso-do-dia" aria-label="Progresso de hoje">
        <div className="progresso-anel" style={{ ["--feito" as string]: `${totalDeHoje === 0 ? 0 : Math.round((feitasHoje / totalDeHoje) * 100)}%` }}>
          <b>{feitasHoje}/{totalDeHoje}</b>
        </div>
        <div className="progresso-texto">
          <strong>{totalDeHoje === 0 ? "Dia livre." : feitasHoje === totalDeHoje ? "Tudo feito por hoje." : "Um passo de cada vez."}</strong>
          <p>{totalDeHoje === 0 ? "Nenhuma tarefa marcada para hoje." : `Você já concluiu ${feitasHoje} de ${totalDeHoje} tarefas planejadas para hoje.`}</p>
        </div>
        <div className="progresso-medidor" aria-hidden="true"><i style={{ width: `${totalDeHoje === 0 ? 0 : Math.round((feitasHoje / totalDeHoje) * 100)}%` }} /></div>
      </section>

      <CartoesDeNumero
        cartoes={[
          { rotulo: "Em aberto", valor: quantasEmAberto, nota: "em todas as listas", icone: ListTodo },
          { rotulo: "Para hoje", valor: quantasParaHoje, nota: quantasParaHoje === 0 ? "nada para hoje" : "inclui as atrasadas", icone: CalendarDays },
          { rotulo: "Concluídas", valor: quantasConcluidas, nota: "já feitas", icone: CheckSquare },
        ]}
      />

      {mensagemDeErro && <p role="alert" className="erro">{mensagemDeErro}</p>}

      {estaCriandoTarefa && (
        <FormularioNovaTarefa aoEnviar={criarEFechar} aoCancelar={() => setEstaCriandoTarefa(false)} />
      )}

      {tarefaEmEdicao && (
        <FormularioNovaTarefa
          key={tarefaEmEdicao.id}
          tarefa={tarefaEmEdicao}
          aoEnviar={salvarEdicao}
          aoCancelar={() => setTarefaEmEdicao(null)}
        />
      )}

      <BarraDeFiltros
        opcoes={[
          { id: "todas", rotulo: "Todas", quantidade: tarefas.length },
          { id: "hoje", rotulo: "Hoje", quantidade: quantasParaHoje },
          { id: "proximas", rotulo: "Próximas", quantidade: tarefas.filter((tarefa) => tarefaCombinaComOFiltro(tarefa, "proximas")).length },
          { id: "concluidas", rotulo: "Concluídas", quantidade: quantasConcluidas },
        ]}
        idEscolhido={filtroEscolhido}
        aoEscolher={setFiltroEscolhido}
        termoDeBusca={termoDeBusca}
        aoMudarBusca={setTermoDeBusca}
        placeholderDaBusca="Buscar tarefas"
      />

      {estaCarregando && <p className="suave">Carregando tarefas…</p>}

      {!estaCarregando && tarefas.length === 0 && (
        <p className="suave">Nenhuma tarefa ainda. Crie a primeira ou peça para o agente registrar uma.</p>
      )}

      {!estaCarregando && tarefas.length > 0 && tarefasVisiveis.length === 0 && (
        <p className="suave">Nenhuma tarefa encontrada. Tente outro filtro ou termo de busca.</p>
      )}

      <div className="tarefas-colunas">
      {gruposDeTarefas.length > 0 ? (
        <div className="painel painel-lista">
          {gruposDeTarefas.map((grupo) => (
            <section key={grupo.situacao} className="grupo-tarefas" aria-label={grupo.rotulo}>
              <h3 className="rotulo-do-grupo">{grupo.rotulo} · {grupo.tarefas.length}</h3>
              <ul className="lista-tarefas">
                {grupo.tarefas.map((tarefa) => (
                  <ItemDeTarefa
                    key={tarefa.id}
                    tarefa={tarefa}
                    aoMudarStatus={mudarStatusDaTarefa}
                    aoEditar={(tarefaSelecionada) => {
                      setEstaCriandoTarefa(false);
                      setTarefaEmEdicao(tarefaSelecionada);
                    }}
                    aoApagar={confirmarApagamento}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : <div />}
        <PaineisLateraisDeTarefas tarefas={tarefas} />
      </div>
    </div>
  );
}
