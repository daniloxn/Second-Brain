// Entrada do frontend: monta o React e carrega os estilos do cofre de notas.
// Não carrega telas ou estilos dos módulos antigos.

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
import "./estilos/configuracoes.css";
import "./estilos/pagina-comum.css";
import "./estilos/notas-conflito.css";
import "./estilos/cofre-inicio.css";
import "./estilos/responsivo.css";
import "./estilos/notas-app.css";
import App from "./App";
ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
