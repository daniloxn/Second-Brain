// Entrada do frontend: monta o React na página e carrega a fonte e os estilos.
// Os estilos ficam em src/estilos/, um arquivo por funcionalidade.

import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "./estilos/base.css";
import "./estilos/botoes.css";
import "./estilos/layout.css";
import "./estilos/arquivos.css";
import "./estilos/cofre.css";
import "./estilos/notas-lista.css";
import "./estilos/notas-editor.css";
import "./estilos/notas-leitura.css";
import "./estilos/notas-backlinks.css";
import "./estilos/tarefas.css";
import "./estilos/segredos.css";
import "./estilos/documentos.css";
import "./estilos/projetos.css";
import "./estilos/agente.css";
import "./estilos/configuracoes.css";
import "./estilos/resumo.css";
import "./estilos/pagina-comum.css";
import "./estilos/visao-geral.css";
import "./estilos/grafo.css";
import "./estilos/grafo-painel.css";
import "./estilos/notas-conflito.css";
import "./estilos/cofre-inicio.css";
import "./estilos/responsivo.css";
import App from "./App";
import { IlhaDoChat } from "./ilha/IlhaDoChat";
import "./estilos/ilha.css";

const modoIlha = new URLSearchParams(window.location.search).has("ilha");
document.documentElement.classList.toggle("modo-ilha", modoIlha);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {modoIlha ? <IlhaDoChat /> : <App />}
  </React.StrictMode>,
);
