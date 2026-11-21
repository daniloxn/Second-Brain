// Painel "Caixa de entrada" da Visão geral: tarefas abertas sem prazo, como as da captura rápida.
// Não busca dados: recebe a lista pronta e avisa a tela quando uma tarefa muda de status.

import type { StatusDaTarefa, TarefaDoContrato } from "../tarefas/contratoTarefas";

interface Props {
  tarefasSemPrazo: TarefaDoContrato[];
  aoMudarStatus: (idDaTarefa: string, novoStatus: StatusDaTarefa) => void;
  aoAbrirTarefas: () => void;
}

/** Quantas tarefas cabem no painel antes do "Ver todas". */
const LIMITE_NO_PAINEL = 5;

export function CaixaDeEntrada({ tarefasSemPrazo, aoMudarStatus, aoAbrirTarefas }: Props) {
  return (
    <section className="painel" aria-labelledby="titulo-caixa-de-entrada">
      <div className="painel-topo">
        <h2 id="titulo-caixa-de-entrada">Caixa de entrada</h2>
        <button type="button" className="painel-link" onClick={aoAbrirTarefas}>Ver todas →</button>
      </div>

      {tarefasSemPrazo.length === 0 ? (
        <p className="painel-vazio">Nada esperando. O que você capturar sem prazo aparece aqui.</p>
      ) : (
        tarefasSemPrazo.slice(0, LIMITE_NO_PAINEL).map((tarefa) => (
          <div key={tarefa.id} className="foco-linha">
            <button
              type="button"
              className="foco-caixa"
              role="checkbox"
              aria-checked={false}
              aria-label={`Marcar ${tarefa.titulo} como feita`}
              onClick={() => aoMudarStatus(tarefa.id, "feita")}
            />

            <div className="foco-corpo">
              <div className="foco-titulo">{tarefa.titulo}</div>
            </div>
          </div>
        ))
      )}
    </section>
  );
}
