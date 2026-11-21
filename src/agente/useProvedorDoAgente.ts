// Provedor do agente escolhido: lista de opções, valor guardado no navegador e troca no backend.
// A tela do agente, as Configurações e a ilha leem a mesma chave do localStorage.

import { useState } from "react";
import { definirProvedorDoAgente } from "./chamadasAgente";

/** Provedores que aparecem na escolha. Mesmos identificadores do backend (`PROVEDORES_DISPONIVEIS`). */
export const PROVEDORES_DO_AGENTE = [
  { id: "opencode", nome: "OpenCode", descricao: "Provedor configurável" },
  { id: "codex", nome: "Codex", descricao: "Agente de código" },
  { id: "claude", nome: "Claude Code", descricao: "Agente de código" },
  { id: "antigravity", nome: "Antigravity", descricao: "Agente de código" },
  { id: "ollama", nome: "Ollama local", descricao: "Somente conversa" },
];

/** Chave do localStorage com o provedor escolhido. */
const CHAVE_DO_PROVEDOR = "segundo-cerebro-provedor";

export function useProvedorDoAgente() {
  const [idDoProvedor, setIdDoProvedor] = useState(() => window.localStorage.getItem(CHAVE_DO_PROVEDOR) ?? "opencode");
  const [erroDoProvedor, setErroDoProvedor] = useState<string | null>(null);

  /** Troca o provedor para os próximos pedidos e guarda a escolha. */
  async function escolherProvedor(id: string) {
    setErroDoProvedor(null);
    try {
      await definirProvedorDoAgente(id);
      window.localStorage.setItem(CHAVE_DO_PROVEDOR, id);
      setIdDoProvedor(id);
    } catch (falha) {
      setErroDoProvedor(String(falha));
    }
  }

  return { idDoProvedor, erroDoProvedor, escolherProvedor };
}
