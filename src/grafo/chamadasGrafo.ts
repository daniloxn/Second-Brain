// Chamadas ao backend da funcionalidade grafo. Componentes passam por aqui, não usam invoke direto.

import { invoke } from "@tauri-apps/api/core";
import type { GrafoDoCofre } from "./contratoGrafo";

/** Notas do cofre ativo e ligações por wikilink. Pode levar um instante em cofres grandes. */
export const buscarGrafoDoCofre = () => invoke<GrafoDoCofre>("grafo_do_cofre");
