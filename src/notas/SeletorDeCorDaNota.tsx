// Seletor de cores para personalizar arquivos, pastas e estrelas/planetas no universo 3D.
// Não persiste sozinho; chama `aoEscolherCor` com hexadecimal #RRGGBB ou null para padrão.

import { Ban } from "lucide-react";

const CORES_PREDEFINIDAS = [
  { nome: "Azul estelar", hex: "#7ab8ff" },
  { nome: "Âmbar solar", hex: "#e7bd8a" },
  { nome: "Esmeralda", hex: "#6fd4a0" },
  { nome: "Violeta nebulosa", hex: "#b894f6" },
  { nome: "Coral", hex: "#f08c84" },
  { nome: "Ciano", hex: "#6bd6e8" },
  { nome: "Prata", hex: "#d9d9dd" },
];

interface Props {
  corAtual: string | null;
  aoEscolherCor: (cor: string | null) => void;
}

/** Exibe amostras de cor e um seletor livre para colorir nota ou pasta. */
export function SeletorDeCorDaNota({ corAtual, aoEscolherCor }: Props) {
  return (
    <div className="seletor-cor" role="group" aria-label="Escolher cor">
      {CORES_PREDEFINIDAS.map((opcao) => {
        const ativa = corAtual?.toLowerCase() === opcao.hex.toLowerCase();
        return (
          <button
            key={opcao.hex}
            type="button"
            className={`seletor-cor-amostra ${ativa ? "seletor-cor-ativa" : ""}`}
            style={{ backgroundColor: opcao.hex }}
            title={opcao.nome}
            aria-label={`Cor ${opcao.nome}`}
            aria-pressed={ativa}
            onClick={() => aoEscolherCor(opcao.hex)}
          />
        );
      })}
      <label className="seletor-cor-livre" title="Escolher cor personalizada">
        <input
          type="color"
          value={corAtual ?? "#7ab8ff"}
          aria-label="Cor personalizada"
          onChange={(evento) => aoEscolherCor(evento.target.value)}
        />
      </label>
      {corAtual && (
        <button
          type="button"
          className="seletor-cor-limpar"
          title="Voltar à cor padrão"
          aria-label="Remover cor personalizada"
          onClick={() => aoEscolherCor(null)}
        >
          <Ban size={13} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
