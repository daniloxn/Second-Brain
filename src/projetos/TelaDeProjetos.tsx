// Painel de projetos: cartões com progresso e, ao escolher um, o resumo, o mapa técnico ou o log do agente.

import { useEffect, useState } from "react";
import { FolderGit2, ListTodo, Plus } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CabecalhoDaPagina } from "../navegacao/CabecalhoDaPagina";
import { CartoesDeNumero } from "../navegacao/CartoesDeNumero";
import { useTarefas } from "../tarefas/useTarefas";
import { criarProjeto, listarProjetos } from "./chamadasProjetos";
import type { ProjetoDoCofre } from "./contratoProjetos";
import { FormularioNovoProjeto } from "./FormularioNovoProjeto";
import { progressoDoProjeto } from "./progressoDoProjeto";
import { descricaoDoProjeto } from "./textosDoProjeto";

type DocumentoDoProjeto = "projeto" | "mapa" | "log";

const ROTULOS_DOS_DOCUMENTOS: Record<DocumentoDoProjeto, string> = {
  projeto: "Projeto",
  mapa: "MAPA.md",
  log: "LOG.md",
};

/** Busca projetos ao abrir e permite criar ou consultar seus documentos de contexto. */
export function TelaDeProjetos() {
  const { tarefas } = useTarefas();
  const [projetos, setProjetos] = useState<ProjetoDoCofre[]>([]);
  const [projetoSelecionado, setProjetoSelecionado] = useState<string | null>(null);
  const [documentoSelecionado, setDocumentoSelecionado] = useState<DocumentoDoProjeto>("projeto");
  const [estaCriandoProjeto, setEstaCriandoProjeto] = useState(false);
  const [estaCarregando, setEstaCarregando] = useState(true);
  const [mensagemDeErro, setMensagemDeErro] = useState<string | null>(null);

  useEffect(() => {
    let telaMontada = true;
    listarProjetos()
      .then((projetosLidos) => {
        if (!telaMontada) return;
        setProjetos(projetosLidos);
        setProjetoSelecionado(projetosLidos[0]?.nome ?? null);
      })
      .catch((erro) => {
        if (telaMontada) setMensagemDeErro(String(erro));
      })
      .finally(() => {
        if (telaMontada) setEstaCarregando(false);
      });
    return () => {
      telaMontada = false;
    };
  }, []);

  /** Cria o projeto e o seleciona imediatamente para revisão dos modelos. */
  async function criarProjetoNoCofre(nome: string) {
    const projetoCriado = await criarProjeto(nome);
    setProjetos((projetosAtuais) => [...projetosAtuais, projetoCriado].sort((a, b) => a.nome.localeCompare(b.nome)));
    setProjetoSelecionado(projetoCriado.nome);
    setDocumentoSelecionado("projeto");
    setEstaCriandoProjeto(false);
    setMensagemDeErro(null);
  }

  const projetoAtual = projetos.find((projeto) => projeto.nome === projetoSelecionado) ?? null;
  const conteudoDoDocumento = projetoAtual?.[documentoSelecionado] ?? "";
  const progressos = projetos.map((projeto) => progressoDoProjeto(projeto, tarefas));
  const quantosComTarefas = progressos.filter((progresso) => progresso !== null).length;
  const quantasAbertas = tarefas.filter((tarefa) => tarefa.status === "aberta" || tarefa.status === "fazendo").length;

  return (
    <div className="pagina tela-projetos">
      <CabecalhoDaPagina
        rotulo="Trabalho com contexto"
        titulo="Projetos"
        descricao="Cada projeto tem um resumo, um mapa técnico e um histórico de trabalho dos agentes."
        acao={
          !estaCriandoProjeto && (
            <button type="button" className="botao-acao" onClick={() => setEstaCriandoProjeto(true)}>
              <Plus size={14} aria-hidden="true" />
              Novo projeto
            </button>
          )
        }
      />

      {estaCriandoProjeto && <FormularioNovoProjeto aoCriar={criarProjetoNoCofre} aoCancelar={() => setEstaCriandoProjeto(false)} />}

      <CartoesDeNumero
        cartoes={[
          { rotulo: "Projetos", valor: projetos.length, nota: "no seu cofre", icone: FolderGit2 },
          { rotulo: "Com tarefas ligadas", valor: quantosComTarefas, complemento: `/ ${projetos.length}`, nota: "têm progresso calculado", icone: ListTodo },
          { rotulo: "Tarefas em aberto", valor: quantasAbertas, nota: "em todos os projetos", icone: ListTodo },
        ]}
      />

      {mensagemDeErro && <p role="alert" className="erro">{mensagemDeErro}</p>}
      {estaCarregando && <p className="suave">Carregando projetos…</p>}

      {!estaCarregando && projetos.length === 0 && (
        <p className="suave">Ainda não há projetos. Crie um para reservar um espaço de trabalho e contexto para os agentes.</p>
      )}

      {projetos.length > 0 && (
        <>
          <ul className="grade-de-projetos">
            {projetos.map((projeto, posicao) => {
              const progresso = progressos[posicao];
              const porcentagem = progresso ? Math.round((progresso.feitas / progresso.total) * 100) : 0;
              return (
                <li key={projeto.nome}>
                  <button
                    type="button"
                    className="cartao-de-projeto"
                    aria-current={projeto.nome === projetoSelecionado ? "true" : undefined}
                    onClick={() => setProjetoSelecionado(projeto.nome)}
                  >
                    <span className="cartao-de-projeto-topo">
                      <span className="projeto-marca">{projeto.nome.charAt(0).toUpperCase()}</span>
                      <span className="cartao-de-projeto-nome">
                        <strong>{projeto.nome}</strong>
                        <small>{projeto.caminhoRelativo}</small>
                      </span>
                    </span>
                    {descricaoDoProjeto(projeto) && <span className="cartao-de-projeto-descricao">{descricaoDoProjeto(projeto)}</span>}
                    <span className="cartao-de-projeto-progresso">
                      <span>{progresso ? `${progresso.feitas} de ${progresso.total} tarefas` : "Sem tarefas ligadas"}</span>
                      {progresso && <strong>{porcentagem}%</strong>}
                    </span>
                    <span className="projeto-trilho" aria-hidden="true"><i style={{ width: `${porcentagem}%` }} /></span>
                    <span className="cartao-de-projeto-rodape">
                      <span>{progresso ? `${progresso.total - progresso.feitas} tarefas abertas` : "Ligue tarefas com uma tag do mesmo nome"}</span>
                      <span>Abrir projeto →</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {projetoAtual && (
            <section className="painel detalhe-projeto" aria-label={`Projeto ${projetoAtual.nome}`}>
              <header className="cabecalho-projeto">
                <div>
                  <h3>{projetoAtual.nome}</h3>
                  <span className="suave">{projetoAtual.caminhoRelativo}</span>
                </div>
                <div className="abas-documentos-projeto" role="tablist" aria-label="Documentos do projeto">
                  {(Object.keys(ROTULOS_DOS_DOCUMENTOS) as DocumentoDoProjeto[]).map((documento) => (
                    <button
                      key={documento}
                      type="button"
                      role="tab"
                      aria-selected={documento === documentoSelecionado}
                      className="filtro"
                      aria-pressed={documento === documentoSelecionado}
                      onClick={() => setDocumentoSelecionado(documento)}
                    >
                      {ROTULOS_DOS_DOCUMENTOS[documento]}
                    </button>
                  ))}
                </div>
              </header>
              <article className="markdown-projeto">
                {conteudoDoDocumento
                  ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{conteudoDoDocumento}</ReactMarkdown>
                  : <p className="suave">O agente ainda não preencheu este documento.</p>}
              </article>
            </section>
          )}
        </>
      )}
    </div>
  );
}
