// Barra de filtros em "chips" com contagem e campo de busca opcional, usada no alto das listas.
// Só desenha e avisa a escolha; a lógica do filtro fica na funcionalidade que usa.

export interface OpcaoDeFiltro<Id extends string> {
  id: Id;
  rotulo: string;
  quantidade: number;
}

interface Props<Id extends string> {
  opcoes: OpcaoDeFiltro<Id>[];
  idEscolhido: Id;
  aoEscolher: (id: Id) => void;
  /** Quando informado, mostra o campo de busca. */
  termoDeBusca?: string;
  aoMudarBusca?: (termo: string) => void;
  placeholderDaBusca?: string;
}

export function BarraDeFiltros<Id extends string>({
  opcoes,
  idEscolhido,
  aoEscolher,
  termoDeBusca,
  aoMudarBusca,
  placeholderDaBusca = "Buscar",
}: Props<Id>) {
  return (
    <div className="filtros" role="toolbar" aria-label="Filtros">
      {opcoes.map((opcao) => (
        <button
          key={opcao.id}
          type="button"
          className="filtro"
          aria-pressed={opcao.id === idEscolhido}
          onClick={() => aoEscolher(opcao.id)}
        >
          {opcao.rotulo} <span>{opcao.quantidade}</span>
        </button>
      ))}
      {aoMudarBusca && (
        <input
          type="search"
          className="filtros-busca"
          value={termoDeBusca ?? ""}
          placeholder={placeholderDaBusca}
          aria-label={placeholderDaBusca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
        />
      )}
    </div>
  );
}
