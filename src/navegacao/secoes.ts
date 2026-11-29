// Navegação compacta do cofre: notas, relações e preferências.
// Não representa os antigos módulos de gestão.
import type { LucideIcon } from "lucide-react";
import { FileText, Waypoints, Settings2 } from "lucide-react";
export type IdDaSecao = "notas" | "grafo" | "configuracoes";
export interface SecaoDoMenu { id: IdDaSecao; titulo: string; icone: LucideIcon }
export const SECOES_DO_MENU: SecaoDoMenu[] = [
  { id: "notas", titulo: "Notas", icone: FileText },
  { id: "grafo", titulo: "Grafo", icone: Waypoints },
  { id: "configuracoes", titulo: "Configurações", icone: Settings2 },
];
