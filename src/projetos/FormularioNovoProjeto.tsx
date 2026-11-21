// Formulário para criar uma pasta de projeto com documentos iniciais para o agente.

import { useState, type FormEvent } from "react";

interface Props {
  aoCriar: (nome: string) => Promise<void>;
  aoCancelar: () => void;
}

/** Valida que o nome não está vazio antes de pedir a criação ao backend. */
export function FormularioNovoProjeto({ aoCriar, aoCancelar }: Props) {
  const [nomeDigitado, setNomeDigitado] = useState("");
  const [mensagemDeErro, setMensagemDeErro] = useState<string | null>(null);
  const [estaCriando, setEstaCriando] = useState(false);

  /** Envia o nome, mantendo o formulário aberto quando a pasta já existe ou é inválida. */
  async function enviarFormulario(evento: FormEvent) {
    evento.preventDefault();
    if (estaCriando || !nomeDigitado.trim()) return;
    setEstaCriando(true);
    setMensagemDeErro(null);
    try {
      await aoCriar(nomeDigitado);
      setNomeDigitado("");
    } catch (erro) {
      setMensagemDeErro(String(erro));
    } finally {
      setEstaCriando(false);
    }
  }

  return (
    <form className="form-novo-projeto" onSubmit={enviarFormulario}>
      <input
        autoFocus
        className="campo"
        value={nomeDigitado}
        maxLength={100}
        placeholder="Nome do projeto, ex.: painel de produção"
        aria-label="Nome do projeto"
        onChange={(evento) => setNomeDigitado(evento.target.value)}
        onKeyDown={(evento) => evento.key === "Escape" && aoCancelar()}
      />
      <button className="botao-acao" type="submit" disabled={estaCriando || !nomeDigitado.trim()}>Criar projeto</button>
      <button className="botao-secundario" type="button" onClick={aoCancelar}>Cancelar</button>
      {mensagemDeErro && <p role="alert" className="erro">{mensagemDeErro}</p>}
    </form>
  );
}
