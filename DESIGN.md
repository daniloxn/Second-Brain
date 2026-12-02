---
name: Segundo Cérebro
description: Editor de notas Markdown com navegação por arquivos e relações.
colors:
  fundo: "#0e0e0f"
  painel: "#161617"
  superficie-elevada: "#1e1e20"
  borda: "#272729"
  texto: "#f2f2f3"
  texto-suave: "#9b9ba0"
  texto-discreto: "#6f6f75"
  acento: "#d9d9dd"
  acento-hover: "#ececef"
  texto-sobre-acento: "#121213"
  erro: "#e8837a"
typography:
  titulo: "Manrope Variable, system-ui, sans-serif"
  corpo: "DM Sans Variable, system-ui, sans-serif"
---

# Design do Segundo Cérebro

O app é um espaço de escrita local inspirado no Obsidian. O usuário abre uma pasta de Markdown, navega pelos arquivos à esquerda, edita no painel principal e explora ligações entre notas. A abordagem da skill Graphify inspira a leitura das conexões reais do cofre: links explícitos, nós conectados, notas isoladas e caminho de volta. O grafo não infere relações que os arquivos não expressam.

## Cores

Os tokens em `src/estilos/base.css` são a fonte de verdade de implementação. Fundo `#0e0e0f`, painel `#161617`, superfície `#1e1e20`, borda `#272729`, texto `#f2f2f3`, texto secundário `#9b9ba0`, acento `#d9d9dd` e erro `#e8837a`. Usar tons neutros fora do grafo, exceto erros. A paleta do universo usa vazio `#08090e`, estrelas `#a9c7e8`, nebulosa `#697bab`, acreção `#e7bd8a`, luz `#fff0d8` e malha `#60738e`, definidos nos tokens `--universo-*`. Halos e poeira estelar são restritos ao cenário do grafo.

## Tipografia e formas

Manrope Variable nos títulos; DM Sans Variable no corpo e nos controles. Corpo em 14px e altura de linha 1,5. O editor prioriza uma largura confortável de leitura. Bordas de 1px e raios pequenos distinguem as superfícies sem competir com o texto.

## Layout

- O universo 3D do grafo é a tela principal permanente do aplicativo e ocupa 100% da janela.
- Um único botão de ícone flutuante no canto superior esquerdo abre o popup para chamar **Arquivos e notas**, **Alterações**, **Selecionar/Trocar pasta**, **Configurações** e busca de estrelas.
- As telas chamadas pelo popup (árvore do cofre recolhível, leitura/edição Markdown com painel de links recolhível, gráfico de alterações e configurações) flutuam por cima do universo em painéis translúcidos com desfoque (`backdrop-filter: blur`), podendo ser arrastadas para qualquer canto da tela, maximizadas e redimensionadas pelas bordas e cantos, enquanto o universo ao redor permanece interativo.
- Qualquer pasta escolhida pelo usuário abre diretamente no estilo Obsidian, sem criar pastas padrão obrigatórias.
- Em telas de até 760px, o painel sobreposto adapta a árvore do cofre acima do leitor de notas.

## Componentes e comportamento

- O editor salva com atraso, expõe o estado de salvamento e abre notas por padrão no modo leitura Markdown (com alternância para edição).
- Wikilinks `[[nota]]` abrem a nota existente ou criam a nota alvo na raiz da pasta aberta. Backlinks mostram referências recebidas.
- O universo 3D mostra as notas da pasta escolhida como estrelas e suas conexões ao redor de um buraco negro central ("Home") com sombra, lente gravitacional, anel de fótons e disco de acreção dourado. A poeira e os rastros luminosos no plano do disco compõem o fundo. Nós mais conectados crescem proporcionalmente em estrelas maiores e mais brilhantes conforme a quantidade de ligações, e clicar no buraco negro abre **Arquivos e notas**.
- Com a câmera controlada pelo usuário, as notas, suas conexões e os rastros orbitam no mesmo plano equatorial ao redor do núcleo. A órbita continua ativa durante a rotação manual da câmera e pausa durante o foco automático, a seleção ou ao passar o ponteiro sobre uma nota. A preferência por movimento reduzido inicia a animação pausada. Arrastar gira a câmera, o botão direito desloca a vista, e a roda e a pinça ajustam o zoom. No teclado, `+` e `-` ajustam o zoom, `Home` ou `R` centralizam a vista e `Espaço` alterna a pausa.
- Configurações contêm o caminho do cofre, atualização e troca de pasta.
- Estados vazios explicam a primeira ação possível. Textos da interface ficam em português.

## Fora do produto

Tarefas, agentes integrados, projetos, segredos, resumos e importação automática não aparecem na interface nem são registrados como comandos do aplicativo. Cofres existentes conservam seus arquivos legados no disco; a navegação de notas os oculta. Cofres novos criam apenas a pasta padrão de notas.
