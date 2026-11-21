// Acessa a janela nativa da ilha e o cursor do sistema, sem renderizar o chat.
import { invoke, isTauri } from "@tauri-apps/api/core";
import { cursorPosition, getCurrentWindow } from "@tauri-apps/api/window";

export const dimensionarIlha = (expandida: boolean, conversa = false, repouso = false) => isTauri()
  ? invoke<void>("dimensionar_ilha", { expandida, conversa, repouso }) : Promise.resolve();
export const recortarQuadroDaIlha = (largura: number, altura: number, raio: number) =>
  invoke<void>("recortar_quadro_da_ilha", { largura, altura, raio });
export const abrirChatNaIlha = (pedido: string | null = null) =>
  invoke<void>("abrir_chat_na_ilha", { pedido });
export type SecaoDaJanelaPrincipal = "configuracoes" | "tarefas" | "projetos" | "notas";
export const abrirJanelaPrincipal = (secao?: SecaoDaJanelaPrincipal) => invoke<void>("abrir_janela_principal", { secao });
export const encerrarAplicativo = () => invoke<void>("encerrar_aplicativo");

// Converte a posição global em coordenadas CSS do conteúdo da janela.
export function acompanharCursorDaIlha(atualizarOlhar: (cursorX: number, cursorY: number) => void) {
  const janelaDaIlha = getCurrentWindow();
  let acompanhandoCursor = true;
  let proximaLeituraDoCursor = 0;

  // Agenda a próxima leitura depois que o Tauri responder para evitar chamadas sobrepostas.
  async function lerCursorDaIlha() {
    try {
      const [cursorDaTela, origemDaIlha] = await Promise.all([cursorPosition(), janelaDaIlha.innerPosition()]);
      if (acompanhandoCursor) atualizarOlhar(
        (cursorDaTela.x - origemDaIlha.x) / window.devicePixelRatio,
        (cursorDaTela.y - origemDaIlha.y) / window.devicePixelRatio,
      );
    } catch {
      // Falhas momentâneas de leitura deixam o último olhar disponível.
    } finally {
      if (acompanhandoCursor) proximaLeituraDoCursor = window.setTimeout(lerCursorDaIlha, 65);
    }
  }

  void lerCursorDaIlha();
  return () => {
    acompanhandoCursor = false;
    window.clearTimeout(proximaLeituraDoCursor);
  };
}
