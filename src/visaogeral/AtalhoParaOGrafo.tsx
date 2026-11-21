// Cartão "Seu conhecimento se conecta": convida a abrir o grafo, com um desenho de órbitas.
// Só navega; o grafo em si fica na funcionalidade grafo.

interface Props {
  aoAbrirGrafo: () => void;
}

export function AtalhoParaOGrafo({ aoAbrirGrafo }: Props) {
  return (
    <section className="atalho-grafo">
      <div>
        <h3>Seu conhecimento se conecta</h3>
        <p>Veja como notas, projetos e ideias se relacionam.</p>
        <button type="button" className="atalho-grafo-link" onClick={aoAbrirGrafo}>Explorar o grafo →</button>
      </div>
      <div className="universo" aria-hidden="true">
        <div className="orbita" />
        <div className="orbita orbita-2" />
        <div className="planeta" />
        <div className="lua" />
        <div className="estrela" />
      </div>
    </section>
  );
}
