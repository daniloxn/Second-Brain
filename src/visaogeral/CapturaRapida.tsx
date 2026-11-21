// Campo de captura rápida da Visão geral: o texto digitado vira uma tarefa sem prazo.
// Não conhece o backend: entrega o título e a tela decide como criar.

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";

interface Props {
  /** Cria a tarefa. Lança erro com a mensagem a mostrar. */
  aoCapturar: (titulo: string) => Promise<void>;
}

export function CapturaRapida({ aoCapturar }: Props) {
  const [textoDigitado, setTextoDigitado] = useState("");
  const [estaSalvando, setEstaSalvando] = useState(false);
  const [mensagemDeErro, setMensagemDeErro] = useState<string | null>(null);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    const titulo = textoDigitado.trim();
    if (!titulo || estaSalvando) return;
    setEstaSalvando(true);
    try {
      await aoCapturar(titulo);
      setTextoDigitado("");
      setMensagemDeErro(null);
    } catch (erro) {
      setMensagemDeErro(String(erro));
    } finally {
      setEstaSalvando(false);
    }
  }

  return (
    <section className="captura" aria-label="Captura rápida">
      <div className="captura-titulo">
        <span className="captura-brilho" aria-hidden="true">✳</span> Tire da cabeça. O Segundo Cérebro guarda.
      </div>
      <form className="captura-formulario" onSubmit={enviar}>
        <Plus size={17} aria-hidden="true" />
        <input
          value={textoDigitado}
          onChange={(evento) => setTextoDigitado(evento.target.value)}
          placeholder="Uma ideia ou tarefa para guardar..."
          aria-label="Nova tarefa"
          autoComplete="off"
        />
        <button type="submit" className="captura-botao" disabled={!textoDigitado.trim() || estaSalvando}>
          Capturar <span aria-hidden="true">↗</span>
        </button>
      </form>
      <div className="captura-rodape">
        <span>Salve primeiro, <b>organize depois</b></span>
        <span className="captura-separador">·</span>
        <span>↵ <b>Enter</b> para adicionar</span>
      </div>
      {mensagemDeErro && <p role="alert" className="erro">{mensagemDeErro}</p>}
    </section>
  );
}
