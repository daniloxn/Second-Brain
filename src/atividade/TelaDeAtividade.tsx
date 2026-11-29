// Tela de alterações do cofre: totais de criação/edição/exclusão, gráfico semanal em SVG
// e histórico detalhado com autor ("Você (App)" vs alterações externas em disco).

import { useEffect, useState } from "react";
import { Activity, Bot, FilePlus2, Pencil, Trash2, User } from "lucide-react";
import { resumoDeAtividade, type DiaDeAtividade, type ResumoDeAtividade } from "./chamadasAtividade";
import "../estilos/atividade.css";

interface Props {
  pastaDoCofre: string;
  versaoDaAtualizacao: number;
  aoAbrirNotaRelativa: (caminhoRelativo: string) => void;
}

type FiltroDeTipo = "todas" | "criada" | "editada" | "apagada";

const ROTULO_TIPO: Record<string, string> = {
  criada: "Criada",
  editada: "Editada",
  apagada: "Apagada",
  renomeada: "Renomeada",
  movida: "Movida",
};

function formatarDataHora(ms: number): string {
  if (!ms) return "";
  return new Date(ms).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function GraficoDeBarras({ dias }: { dias: DiaDeAtividade[] }) {
  const larguraTotal = 640;
  const alturaTotal = 160;
  const topo = 14;
  const base = 132;
  const areaAltura = base - topo;

  const valorMaximo = Math.max(
    1,
    ...dias.flatMap((dia) => [dia.criadas, dia.editadas, dia.apagadas]),
  );

  const larguraGrupo = larguraTotal / Math.max(dias.length, 1);
  const larguraBarra = Math.min(14, Math.floor((larguraGrupo - 24) / 3));

  return (
    <svg
      className="atividade-grafico-svg"
      viewBox={`0 0 ${larguraTotal} ${alturaTotal}`}
      role="img"
      aria-label="Gráfico de alterações nos últimos 7 dias"
    >
      {[0.25, 0.5, 0.75, 1].map((fracao) => {
        const y = base - areaAltura * fracao;
        return (
          <line
            key={fracao}
            x1={0}
            y1={y}
            x2={larguraTotal}
            y2={y}
            stroke="rgba(255,255,255,0.08)"
            strokeDasharray="3 4"
          />
        );
      })}
      <line x1={0} y1={base} x2={larguraTotal} y2={base} stroke="rgba(255,255,255,0.16)" />

      {dias.map((dia, indice) => {
        const centro = indice * larguraGrupo + larguraGrupo / 2;
        const series = [
          { chave: "criadas", valor: dia.criadas, cor: "#6fd4a0", rotulo: "criadas" },
          { chave: "editadas", valor: dia.editadas, cor: "#7ab8ff", rotulo: "editadas" },
          { chave: "apagadas", valor: dia.apagadas, cor: "#e8837a", rotulo: "apagadas" },
        ];
        const deslocamentoInicial = -((series.length * larguraBarra + (series.length - 1) * 4) / 2);

        return (
          <g key={dia.dia}>
            {series.map((serie, sIndice) => {
              const altura = serie.valor === 0 ? 2 : Math.max(4, (serie.valor / valorMaximo) * areaAltura);
              const x = centro + deslocamentoInicial + sIndice * (larguraBarra + 4);
              const y = base - altura;
              return (
                <rect
                  key={serie.chave}
                  x={x}
                  y={y}
                  width={larguraBarra}
                  height={altura}
                  rx={3}
                  fill={serie.valor === 0 ? "rgba(255,255,255,0.07)" : serie.cor}
                >
                  <title>{`${dia.rotulo}: ${serie.valor} ${serie.rotulo}`}</title>
                </rect>
              );
            })}
            <text
              x={centro}
              y={150}
              textAnchor="middle"
              fill="rgba(180,184,196,0.8)"
              fontSize="11"
            >
              {dia.rotulo}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Exibe métricas acumuladas, gráfico dos últimos 7 dias e lista auditável de alterações. */
export function TelaDeAtividade({ pastaDoCofre, versaoDaAtualizacao, aoAbrirNotaRelativa }: Props) {
  const [resumo, setResumo] = useState<ResumoDeAtividade | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<FiltroDeTipo>("todas");

  useEffect(() => {
    let ativo = true;
    resumoDeAtividade()
      .then((dados) => {
        if (!ativo) return;
        setResumo(dados);
        setErro(null);
      })
      .catch((falha) => {
        if (ativo) setErro(String(falha));
      });
    return () => {
      ativo = false;
    };
  }, [pastaDoCofre, versaoDaAtualizacao]);

  if (erro) {
    return (
      <div className="atividade">
        <p role="alert" className="erro">{erro}</p>
      </div>
    );
  }

  if (!resumo) {
    return (
      <div className="atividade">
        <p className="suave">Carregando histórico de alterações…</p>
      </div>
    );
  }

  const listaFiltrada =
    filtro === "todas"
      ? resumo.recentes
      : resumo.recentes.filter((item) => item.tipo === filtro);

  return (
    <div className="atividade">
      <header className="atividade-topo">
        <h1>Alterações no cofre</h1>
        <p>Contagem de criação, edição e exclusão de notas com rastreamento de alterações dentro e fora do app.</p>
      </header>

      <section className="atividade-cartoes" aria-label="Totais de alterações">
        <article className="atividade-cartao">
          <div className="atividade-cartao-cabecalho">
            <span>Criadas</span>
            <FilePlus2 size={15} className="atividade-cor-criada" aria-hidden="true" />
          </div>
          <strong>{resumo.totais.criadas}</strong>
        </article>
        <article className="atividade-cartao">
          <div className="atividade-cartao-cabecalho">
            <span>Editadas</span>
            <Pencil size={15} className="atividade-cor-editada" aria-hidden="true" />
          </div>
          <strong>{resumo.totais.editadas}</strong>
        </article>
        <article className="atividade-cartao">
          <div className="atividade-cartao-cabecalho">
            <span>Apagadas</span>
            <Trash2 size={15} className="atividade-cor-apagada" aria-hidden="true" />
          </div>
          <strong>{resumo.totais.apagadas}</strong>
        </article>
        <article className="atividade-cartao">
          <div className="atividade-cartao-cabecalho">
            <span>Total registrado</span>
            <Activity size={15} aria-hidden="true" />
          </div>
          <strong>{resumo.totais.total}</strong>
        </article>
      </section>

      <section className="atividade-bloco">
        <div className="atividade-bloco-topo">
          <h2>Últimos 7 dias</h2>
          <div className="atividade-legenda">
            <span><i className="atividade-ponto atividade-ponto-criada" />Criadas</span>
            <span><i className="atividade-ponto atividade-ponto-editada" />Editadas</span>
            <span><i className="atividade-ponto atividade-ponto-apagada" />Apagadas</span>
          </div>
        </div>
        <GraficoDeBarras dias={resumo.ultimosDias} />
      </section>

      <section className="atividade-bloco">
        <div className="atividade-bloco-topo">
          <h2>Histórico recente</h2>
          <div className="atividade-filtros" role="group" aria-label="Filtrar alterações">
            {(
              [
                ["todas", "Todas"],
                ["criada", "Criadas"],
                ["editada", "Editadas"],
                ["apagada", "Apagadas"],
              ] as Array<[FiltroDeTipo, string]>
            ).map(([chave, rotulo]) => (
              <button
                key={chave}
                type="button"
                aria-pressed={filtro === chave}
                onClick={() => setFiltro(chave)}
              >
                {rotulo}
              </button>
            ))}
          </div>
        </div>

        {listaFiltrada.length === 0 ? (
          <p className="suave">Nenhuma alteração registrada ainda para este filtro.</p>
        ) : (
          <div className="atividade-lista">
            {listaFiltrada.map((registro) => {
              const podeAbrir = registro.tipo !== "apagada";
              return (
                <div key={registro.id} className="atividade-linha">
                  <div className="atividade-linha-principal">
                    <span className={`atividade-selo-tipo atividade-tipo-${registro.tipo}`}>
                      {ROTULO_TIPO[registro.tipo] ?? registro.tipo}
                    </span>
                    <div className="atividade-nota-info">
                      {podeAbrir ? (
                        <button
                          type="button"
                          className="atividade-nota-link"
                          onClick={() => aoAbrirNotaRelativa(registro.caminho)}
                        >
                          {registro.nomeDaNota}
                        </button>
                      ) : (
                        <strong>{registro.nomeDaNota}</strong>
                      )}
                      <span>
                        {registro.caminho}
                        {registro.detalhe ? ` · ${registro.detalhe}` : ""}
                      </span>
                    </div>
                  </div>
                  <div className="atividade-meta">
                    <span
                      className={`atividade-autor ${registro.origem === "externo" ? "atividade-autor-externo" : ""}`}
                    >
                      {registro.origem === "externo" ? (
                        <Bot size={12} aria-hidden="true" />
                      ) : (
                        <User size={12} aria-hidden="true" />
                      )}
                      <span>{registro.autor}</span>
                    </span>
                    <small>{formatarDataHora(registro.dataHoraMs)}</small>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <p className="atividade-nota-tecnica">
        Como é registrado: ações feitas por você no aplicativo são gravadas na hora como <strong>Você (App)</strong>. Alterações feitas direto na pasta por fora (agentes ou outro editor) são comparadas pelo observador de disco em tempo real e registradas como <strong>Externo (agente / editor)</strong>.
      </p>
    </div>
  );
}
