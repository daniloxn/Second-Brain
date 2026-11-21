// Resumo da última semana: quanto o agente trabalhou e o que ele mudou, mais as tarefas concluídas.
// Os números vêm prontos do backend. O tempo é do agente, não do usuário.

import { useEffect, useState } from "react";
import { Bot, CheckSquare, Clock, FilePlus, FilePen, ListPlus, MessageSquare } from "lucide-react";
import { CabecalhoDaPagina } from "../navegacao/CabecalhoDaPagina";
import { CartoesDeNumero, type CartaoDeNumero } from "../navegacao/CartoesDeNumero";
import { resumoDaSemana } from "./chamadasResumo";
import type { ResumoDaSemana } from "./contratoResumo";
import { formatarTempoDoAgente, periodoDaSemana } from "./regrasDoResumo";

export function TelaDoResumo() {
  const [resumo, setResumo] = useState<ResumoDaSemana | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    resumoDaSemana().then(setResumo).catch((falha) => setErro(String(falha)));
  }, []);

  if (erro) return <p role="alert" className="erro">{erro}</p>;
  if (!resumo) return <p className="suave">Calculando a semana…</p>;

  const cartoes: CartaoDeNumero[] = [
    { rotulo: "Pedidos ao agente", valor: resumo.pedidosDoAgente, nota: "nos últimos sete dias", icone: MessageSquare },
    { rotulo: "Tempo do agente", valor: formatarTempoDoAgente(resumo.tempoDoAgenteEmMs), nota: `${resumo.pedidosComTempoMedido} de ${resumo.pedidosDoAgente} pedidos com tempo medido`, icone: Clock },
    { rotulo: "Linhas alteradas", valor: resumo.linhasAlteradasPeloAgente, nota: "pelo agente", icone: Bot },
    { rotulo: "Notas criadas", valor: resumo.notasCriadasPeloAgente, nota: "pelo agente", icone: FilePlus },
    { rotulo: "Notas alteradas", valor: resumo.notasAlteradasPeloAgente, nota: "pelo agente", icone: FilePen },
    { rotulo: "Tarefas criadas", valor: resumo.tarefasCriadasPeloAgente, nota: "pelo agente", icone: ListPlus },
    { rotulo: "Tarefas concluídas", valor: resumo.tarefasConcluidas, nota: "por você ou pelo agente", icone: CheckSquare },
  ];

  return (
    <div className="pagina">
      <CabecalhoDaPagina
        rotulo="O que aconteceu"
        titulo="Resumo da semana"
        descricao={`Últimos sete dias, de ${periodoDaSemana(resumo.inicio, resumo.fim)}.`}
      />
      <CartoesDeNumero cartoes={cartoes} />
      <p className="suave pequeno resumo-rodape">
        O tempo soma só as rodadas do agente com medição; pedidos anteriores à medição ficam de fora. Isso mede o trabalho do
        agente, não o seu. Tarefas concluídas antes desta versão não têm data e não entram.
      </p>
    </div>
  );
}
