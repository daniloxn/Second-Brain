// Lista de todas as notas do cofre em cartões, com filtro por pasta, busca e criação de nota nova.

import { useMemo, useState } from "react";
import { FileText, Folder, Plus } from "lucide-react";
import { BarraDeFiltros } from "../navegacao/BarraDeFiltros";
import { CabecalhoDaPagina } from "../navegacao/CabecalhoDaPagina";
import type { NotaIndice } from "./chamadasNotas";
import { caminhoRelativoAoCofre, pastaDaNota } from "./nomesDeNota";
import { FormularioNovaNota } from "./FormularioNovaNota";

/** Quantas pastas aparecem como filtro; as demais entram só em "Todas". */
const MAXIMO_DE_PASTAS_NO_FILTRO = 4;

interface Props {
  notas: NotaIndice[];
  pastaDoCofre: string;
  aoAbrirNota: (caminhoDaNota: string) => void;
  /** Cria a nota e abre. Deve lançar erro com a mensagem a mostrar. */
  aoCriarNota: (nomeDigitado: string) => Promise<void>;
}

export function ListaDeNotas({ notas, pastaDoCofre, aoAbrirNota, aoCriarNota }: Props) {
  const [estaCriandoNota, setEstaCriandoNota] = useState(false);
  const [pastaEscolhida, setPastaEscolhida] = useState("todas");
  const [termoDeBusca, setTermoDeBusca] = useState("");

  /** Pergunta ao formulário se a criação deu certo: se sim, fecha ele. */
  async function criarEFechar(nomeDigitado: string) {
    await aoCriarNota(nomeDigitado);
    setEstaCriandoNota(false);
  }

  const pastasComQuantidade = useMemo(() => {
    const contagem = new Map<string, number>();
    for (const nota of notas) {
      const pasta = pastaDaNota(nota.caminho, pastaDoCofre);
      contagem.set(pasta, (contagem.get(pasta) ?? 0) + 1);
    }
    return [...contagem.entries()].sort((a, b) => b[1] - a[1]);
  }, [notas, pastaDoCofre]);

  // Uma nota sorteada ao abrir a tela, para o painel "Relembre".
  const notaParaRelembrar = useMemo(() => (notas.length === 0 ? null : notas[Math.floor(Math.random() * notas.length)]), [notas]);

  const termo = termoDeBusca.trim().toLowerCase();
  const notasVisiveis = notas.filter(
    (nota) =>
      (pastaEscolhida === "todas" || pastaDaNota(nota.caminho, pastaDoCofre) === pastaEscolhida) &&
      (!termo || nota.nome.toLowerCase().includes(termo)),
  );

  return (
    <div className="pagina">
      <CabecalhoDaPagina
        rotulo="Conhecimento que fica"
        titulo="Notas"
        descricao="Ideias, aprendizados e referências para encontrar quando precisar."
        acao={
          !estaCriandoNota && (
            <button type="button" className="botao-acao" onClick={() => setEstaCriandoNota(true)}>
              <Plus size={14} aria-hidden="true" />
              Nova nota
            </button>
          )
        }
      />

      {estaCriandoNota && (
        <FormularioNovaNota aoEnviarNome={criarEFechar} aoCancelar={() => setEstaCriandoNota(false)} />
      )}

      <BarraDeFiltros
        opcoes={[
          { id: "todas", rotulo: "Todas", quantidade: notas.length },
          ...pastasComQuantidade.slice(0, MAXIMO_DE_PASTAS_NO_FILTRO).map(([pasta, quantidade]) => ({ id: pasta, rotulo: pasta, quantidade })),
        ]}
        idEscolhido={pastaEscolhida}
        aoEscolher={setPastaEscolhida}
        termoDeBusca={termoDeBusca}
        aoMudarBusca={setTermoDeBusca}
        placeholderDaBusca="Buscar nas suas notas"
      />

      <div className="notas-colunas">
        <div>
      {notas.length === 0 ? (
        <p className="suave">Nenhuma nota ainda. Crie a primeira para começar seu cérebro.</p>
      ) : notasVisiveis.length === 0 ? (
        <p className="suave">Nenhuma nota encontrada. Tente outro filtro ou termo de busca.</p>
      ) : (
        <ul className="grade-de-notas">
          {notasVisiveis.map((nota) => (
            <li key={nota.caminho}>
              <button type="button" className="cartao-de-nota" onClick={() => aoAbrirNota(nota.caminho)}>
                <span className="cartao-de-nota-topo">
                  <span className="etiqueta-neutra">{pastaDaNota(nota.caminho, pastaDoCofre)}</span>
                  <FileText size={15} aria-hidden="true" />
                </span>
                <span className="cartao-de-nota-titulo">{nota.nome}</span>
                <span className="cartao-de-nota-caminho">{caminhoRelativoAoCofre(nota.caminho, pastaDoCofre)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
        </div>
        <aside className="notas-lateral">
          <section className="painel">
            <div className="painel-topo"><h3>Pastas</h3></div>
            {pastasComQuantidade.length === 0 ? (
              <p className="painel-vazio">Nenhuma pasta com notas ainda.</p>
            ) : (
              pastasComQuantidade.map(([pasta, quantidade]) => (
                <button key={pasta} type="button" className="colecao-linha" onClick={() => setPastaEscolhida(pasta)}>
                  <span className="colecao-simbolo"><Folder size={14} aria-hidden="true" /></span>
                  <span className="colecao-nome">{pasta}</span>
                  <span className="colecao-quantidade">{quantidade}</span>
                </button>
              ))
            )}
          </section>
          {notaParaRelembrar && (
            <section className="painel">
              <div className="painel-topo"><h3>Relembre</h3></div>
              <button type="button" className="relembrar-nota" onClick={() => aoAbrirNota(notaParaRelembrar.caminho)}>
                <small>{pastaDaNota(notaParaRelembrar.caminho, pastaDoCofre)}</small>
                <strong>{notaParaRelembrar.nome}</strong>
                <span>Abrir nota →</span>
              </button>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
