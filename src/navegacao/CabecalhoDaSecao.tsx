// Barra do topo da área principal: caminho de navegação ("Seu espaço / Seção").
// As ações gerais (atualizar, trocar cofre, mostrar pastas) ficam em Configurações.

interface Props {
  tituloDaSecao: string;
}

export function CabecalhoDaSecao({ tituloDaSecao }: Props) {
  return (
    <header className="topo">
      <h1 className="migalhas">
        Seu espaço <span className="migalhas-barra">/</span> <b>{tituloDaSecao}</b>
      </h1>
    </header>
  );
}
