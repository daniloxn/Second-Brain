# Registro de bugs

## A órbita automática girava a vista inteira do grafo — 2026-11-30

**Ambiente, sintoma e reprodução.** Abra o grafo com um cofre de notas no aplicativo Tauri. Deixe a órbita ativa e mantenha o ponteiro fora das estrelas por alguns segundos. O fundo, o buraco negro e as notas mudavam de perspectiva juntos, dando a impressão de que a tela girava.

**Causa confirmada.** A animação acionava `OrbitControls.autoRotate` em [cenaDoUniverso.ts](../src/grafo/cenaDoUniverso.ts). Esse controle gira a câmera. As estrelas e as ligações mantinham suas posições no mundo.

**Correção.** A câmera fica fixa durante a animação automática. Notas, planetas e ligações orbitam em um grupo, com seleção e projeção dos títulos nas posições exibidas. A busca mira a posição atual da estrela e a atualização do cofre preserva a fase da órbita. A navegação manual continua em [cameraDoUniverso.ts](../src/grafo/cameraDoUniverso.ts), a seleção em [ponteiroDoUniverso.ts](../src/grafo/ponteiroDoUniverso.ts) e os títulos em [rotulosDoUniverso.ts](../src/grafo/rotulosDoUniverso.ts). A composição ganhou [rastros orbitais](../src/grafo/rastrosOrbitais3D.ts), [nebulosa escura](../src/grafo/cosmosFundo3D.ts), um [anel luminoso e disco estratificado](../src/grafo/buracoNegroShader.ts) e [poeira de acreção](../src/grafo/poeiraDeAcrecao3D.ts).

**Validação.** `npm run build`, `cargo check` e `git diff --check` passaram. No Chromium com WebGL e um cofre simulado de 66 notas, a composição foi conferida em 1280 × 900 e 440 × 840. O teste da cena confirmou posição e alvo da câmera fixos enquanto as estrelas e os títulos avançam, pausa, hover, clique, duplo clique, foco na posição em órbita, arraste, zoom, retorno ao núcleo, restauração da fase ao recriar a cena e movimento reduzido. Pendentes a conferência na janela nativa do Tauri e o desempenho com cofres grandes.

## Alterações externas na pasta não atualizavam o app em tempo real — 2026-11-28

**Sintoma e reprodução.** Ao apagar, criar ou editar arquivos diretamente na pasta aberta fora do aplicativo (pelo explorador do sistema ou por agentes externos), a árvore lateral, a nota aberta, os backlinks e o universo 3D continuavam exibindo os dados antigos até que uma alteração fosse feita dentro do próprio app ou a pasta fosse reaberta.

**Causa confirmada.** O backend em `src-tauri/src/` lia a pasta apenas sob demanda nas chamadas de comando (`listar_arvore`, `listar_notas`, `grafo_do_cofre`, `ler_nota`) e não mantinha nenhum observador do sistema de arquivos nem verificação ao retomar o foco da janela.

**Correção.** Adicionado `ObservadorDoCofre` em [observador.rs](src-tauri/src/cofre/observador.rs) com `notify` (`RecommendedWatcher` recursivo agrupando rajadas em 220 ms) e o comando `assinatura_do_cofre` em [comandos.rs](src-tauri/src/cofre/comandos.rs), iniciados na abertura do app ([lib.rs](src-tauri/src/lib.rs)) e a cada troca de pasta. No frontend, [observadorDeArquivos.ts](src/cofre/observadorDeArquivos.ts), [App.tsx](src/App.tsx), [useCofreAberto.ts](src/cofre/useCofreAberto.ts), [useSalvamentoDaNota.ts](src/notas/useSalvamentoDaNota.ts), [PainelBacklinks.tsx](src/notas/PainelBacklinks.tsx), [cenaDoUniverso.ts](src/grafo/cenaDoUniverso.ts) e [TelaDoGrafoDeNotas.tsx](src/grafo/TelaDoGrafoDeNotas.tsx) sincronizam árvore, grafo 3D (preservando câmera e estrela selecionada ainda existente), backlinks e o texto da nota aberta (fechando automaticamente a leitura se o arquivo for apagado por fora).

**Validação.** `cargo test --lib` (`43/43` passaram, incluindo os novos testes do observador e da assinatura de pasta), `npm run build` e verificação em Chromium/Playwright simulando exclusão, criação e edição externa na pasta aberta.

## Menu de contexto dos arquivos abre deslocado dentro do painel sobreposto — 2026-11-28

**Sintoma e reprodução.** Ao abrir o painel **Arquivos e notas** e clicar no botão `...` ou com o botão direito sobre um arquivo da árvore lateral, o menu de opções aparecia deslocado para o centro/base da área de leitura em vez de abrir junto ao item clicado.

**Causa confirmada.** O elemento `.universo-sobreposicao` possui `backdrop-filter: blur(26px) saturate(135%)`, o que em CSS cria um novo *containing block* para descendentes com `position: fixed`. Como `MenuContextoArquivo.tsx` era renderizado dentro da árvore de `ExploradorDeArquivos`, as coordenadas globais da viewport (`clientX`/`clientY` e `getBoundingClientRect()`) eram somadas à origem deslocada de `.universo-sobreposicao`.

**Correção.** `MenuContextoArquivo.tsx` passou a montar o menu diretamente em `document.body` via `createPortal` e recalcular os limites da viewport pelo tamanho real do menu (`useLayoutEffect`). Fluxos de criação, renomeação, movimentação e histórico já ficam fora de `.universo-sobreposicao`, em `.universo-sobreposicao-veu` (`inset: 0`).

**Validação.** `npm run build` e verificação visual em Chromium/Playwright (`1280×800`) conferiram a ancoragem exata ao lado do botão `...` do item clicado na árvore.

## Links Markdown relativos para notas sem destaque, clique ou backlinks — 2026-11-28

**Sintoma e reprodução.** Em notas usando links Markdown padrão como `[Preferências de Trabalho](../Preferências de Trabalho.md)`, o leitor exibia texto bruto em vez de link clicável, sem destaque visual e com `LINKS PARA ESTA NOTA · 0` (e sem ligação no grafo 3D).

**Causa confirmada.** O parser CommonMark/`react-markdown` ignorava links com espaços não codificados em `(...)`, `LeituraMarkdown.tsx` não redirecionava links `.md` para abertura de nota, `notas-leitura.css` usava cor quase igual ao texto e `src-tauri/src/notas/wikilinks.rs` extraía apenas `[[wikilinks]]`.

**Correção.** `src/notas/wikilinks.ts`, `src/notas/LeituraMarkdown.tsx`, `src/notas/acoesDeNota.ts` e `src/App.tsx` passaram a converter links `.md` relativos (inclusive com espaços e `../`) para abertura direta de nota no app, e `PainelBacklinks.tsx` passou a listar tanto **Links nesta nota** quanto **Links para esta nota**. `notas-leitura.css` e `temaDoEditor.ts` destacam os links em azul estelar com fundo e borda visíveis. `src-tauri/src/notas/wikilinks.rs` também extrai links Markdown `.md` para backlinks e grafo 3D.

**Validação.** `npm run build` (`1.24s`), `cargo test --lib` (`41/41` passaram) e verificação visual em Chromium/Playwright (`1280×800`) confirmaram destaque, clique abrindo `Métodos e Critérios.md` e exibição nos painéis de saída e backlinks.

## Grafo 2D com aparência cartunesca e sem tela cheia — 2026-11-27

**Sintoma e reprodução.** Ao abrir o aplicativo no Windows/Tauri, o grafo exibia um desenho 2D em SVG com barras laterais, cabeçalho e lista fixa ocupando parte da tela, sem rotação em 3D nem realismo de buraco negro.

**Causa confirmada.** A substituição anterior para SVG (`EspacoTempo.tsx` e `UniversoNavegavel.tsx`) achatava as coordenadas 3D calculadas pelo backend em `src-tauri/src/grafo/` e mantinha o layout com barra lateral e painel fixo no modo grafo.

**Correção.** O grafo foi reconstruído em WebGL 3D com `three` (`cenaDoUniverso.ts`, `buracoNegroShader.ts`, `buracoNegro3D.ts`, `espacoTempo3D.ts`, `estrelas3D.ts`, `corposCelestes3D.ts`, `ligacoes3D.ts`, `cosmosFundo3D.ts`), incluindo raymarching relativístico do horizonte de eventos, anel de fótons, disco de acreção com Doppler e lente gravitacional, poço de curvatura 3D, estrelas brilhantes com crescimento por conexões (formando mini planetas 3D e supernovas) e pós-processamento `UnrealBloomPass`. `src/App.tsx` e `TelaDoGrafoDeNotas.tsx` mantêm o universo 3D como tela principal permanente com apenas o botão de ícone flutuante (`MenuFlutuanteDoUniverso.tsx`) para chamar arquivos, leitura de notas e configurações em painéis translúcidos com desfoque (`PainelSobrepostoDoUniverso.tsx`), além de abrir qualquer pasta no estilo Obsidian sem criar estrutura padrão em `src-tauri/src/cofre/comandos.rs`.

**Validação.** `npm run build`, `cargo check` e verificação visual com Playwright WebGL (`1280×800`) passaram após as edições finais. Pendente: conferência direta dentro da janela nativa Tauri WebView2 no cofre real do usuário.

## Universo do grafo sem movimento ou navegação — 2026-11-23

**Sintoma e reprodução.** No grafo do aplicativo Tauri/Windows, tentar arrastar o cenário ou usar a roda não movia a câmera; notas, poeira e disco permaneciam estáticos.

**Causa confirmada.** O SVG possuía somente geometria estática, sem câmera, eventos de navegação ou animações.

**Correção.** `src/grafo/UniversoNavegavel.tsx` adiciona câmera com zoom ancorado, arraste por ponteiros, pinça, teclado, restauração e pausa. `TelaDoGrafoDeNotas.tsx`, `EspacoTempo.tsx` e `src/estilos/grafo-universo.css` adicionam órbita conjunta de notas/conexões, poeira em contrarrotação e fluxo de acreção. Arrastes suprimem cliques acidentais e o movimento reduzido inicia pausado.

**Validação.** `npm run build` e `cargo check` passaram. Navegador com 70 notas simuladas: cenário conferido em 1280×792 e 390×844; roda alterou zoom de 1 para 1,2214, seta deslocou a câmera em 45 unidades, Home restaurou `translate(0 0) scale(1)`, pausa retornou `animationPlayState: paused` e seleção exibiu o detalhe correto. Os dados simulados ficaram apenas no navegador e não alteraram o cofre. Pendentes: arraste físico, pinça em dispositivo real, preferência de movimento reduzido e desempenho com 1.500 notas no WebView do Windows.


## Aplicativo abre na lista de notas em vez do grafo

**Ambiente e sintoma.** Na janela principal do aplicativo Windows/Tauri, um cofre já configurado abria na seção Notas. A tela inicial desejada é o Grafo.

**Reprodução.** Abra o aplicativo com um cofre configurado. Após o carregamento, observe a seção ativa no trilho lateral e o conteúdo principal.

**Causa confirmada.** O estado inicial `idDaSecaoAtiva` em `src/App.tsx` estava definido como `"notas"`.

**Correção.** O estado inicial passa a ser `"grafo"`. A abertura de uma nota pelo explorador ou pelo grafo ainda ativa a seção Notas. Arquivo envolvido: `src/App.tsx`.

**Testes e validação pendente.** `npm run build`, `cargo check` e `git diff --check -- src/App.tsx docs/bugs.md` passaram. A abertura visual da janela com um cofre configurado e o fluxo sem cofre ainda precisam ser conferidos em execução.

## Módulos antigos misturados ao cofre de notas

**Ambiente e sintoma.** Aplicativo Windows/Tauri. A navegação e o grafo exibiam tarefas e outros arquivos internos ao lado das notas; o app também iniciava serviços do agente e avisos de tarefas.

**Reprodução.** Abra um cofre antigo com `tarefas/`, `_sistema/` e notas Markdown. Observe a árvore, a lista e o grafo. Em uma instalação nova, veja as pastas criadas automaticamente.

**Causa confirmada.** O índice varria todos os arquivos `.md`, o grafo tratava `tarefas/` como nós próprios e a estrutura inicial criava pastas dos módulos antigos. `lib.rs` ainda registrava os comandos e serviços.

**Correção.** A janela passa a apresentar notas, árvore, grafo plano e configurações do cofre. O índice, a árvore e o grafo ignoram pastas legadas; o Tauri não registra tarefas, agentes, projetos, segredos, resumos ou importação. Cofres novos criam só a pasta padrão de notas. Arquivos envolvidos: `src/App.tsx`, `src/navegacao/`, `src/grafo/TelaDoGrafoDeNotas.tsx`, `src-tauri/src/lib.rs`, `src-tauri/src/notas/indice.rs`, `src-tauri/src/grafo/` e `src-tauri/src/cofre/`.

**Testes e validação pendente.** `npm run build`, `cargo check` e `cargo test --lib` passaram (33 testes). O teste Rust do grafo cobre links entre notas e exclusão de tarefas. `tauri dev` iniciou a janela; a inspeção visual automatizada ficou pendente porque a conexão nativa do Computer Use não estava disponível. Arquivos legados permanecem no disco, sem fluxo de edição no app; a migração ou remoção desses arquivos não faz parte desta correção.

## Conversa da ilha com controles sem contexto

**Ambiente e sintoma.** Na conversa da ilha do Segundo Cérebro no Windows/Tauri, apareciam seletor de modo, anexos, pasta de destino, engrenagem e uma aba de opções. Esses controles comprimiam o diálogo e separavam o mascote da conversa.

**Reprodução.** Abra a ilha, entre em Conversa e observe os controles acima do campo e a engrenagem à direita. Abra as opções para ver o seletor de provedor e o histórico.

**Causa.** A ilha reutilizava o formulário completo do agente e tinha uma tela secundária própria. O mascote ainda estava dentro de um cartão decorativo.

**Correção.** O formulário compacto da ilha mostra apenas texto e envio; o formulário completo mantém os demais recursos. O provedor passou para a linha de estado da conversa, e a aba de opções e o atalho de configurações foram removidos da ilha. O mascote fica exposto diretamente na superfície. Arquivos: [formulário](../src/agente/FormularioDoPedido.tsx), [conversa](../src/ilha/ChatDaIlha.tsx), [ilha](../src/ilha/IlhaDoChat.tsx), [estilos](../src/estilos/ilha.css) e [design](../DESIGN.md).

**Testes e validação pendente.** `npm run build`, `cargo check` e `git diff --check` passaram. Falta validar visualmente no WebView2 a conversa com mensagens longas, o seletor de provedor, foco por teclado e a largura estreita. A tela completa do agente conserva modo, anexos, destino e histórico; esses fluxos não foram alterados.

## Ilha do agente salta para a esquerda durante a expansão

**Ambiente.** Aplicativo desktop Segundo Cérebro no Windows, com Tauri e WebView2.

**Sintoma.** A ilha aparece por um instante à esquerda do centro esperado. No quadro seguinte, volta ao centro e inicia a expansão. A captura do usuário mostrou o salto ao sair da estrela ociosa. Depois da correção desse fluxo, o usuário relatou o mesmo sintoma ao abrir o chat.

### Despertar da estrela · correção aplicada

1. Aguarde a ilha recolher até a estrela.
2. Passe o mouse sobre a estrela e observe o primeiro quadro da expansão.
3. Antes da correção, a janela nativa passava de 56 × 22 para 248 × 36 px lógicos. Mesmo com posição e tamanho aplicados juntos via `SetWindowPos`, a mudança da janela e a atualização da área interna do WebView podiam aparecer em quadros diferentes. Isso explica o deslocamento temporário observado nesse caminho.
4. A janela nativa agora mantém 248 × 36 px lógicos nos dois estados. Em repouso, `SetWindowRgn` limita a área visível e clicável à faixa central de 56 × 22 px. Ao despertar, o recorte é removido e a ilha cresce pelo CSS com a mesma origem. O mascote e a estrela são desenhados no mesmo canvas durante a transição.

**Validação.** O build do frontend e o `cargo check` passaram. No teste nativo, a área clicável ociosa media 56 px, o recorte foi removido ao despertar e as bordas horizontais da janela permaneceram nas mesmas coordenadas ao longo de 32 amostras. Esse teste cobriu a passagem de estrela para faixa.

### Abertura do chat · correção aplicada

1. Desperte a ilha até a faixa compacta.
2. Abra o painel e selecione **Conversar**. Observe o primeiro quadro. Verifique também a abertura direta pelo atalho, que percorre outro caminho.
3. Antes da correção, abrir o painel ou o chat redimensionava a janela nativa e movia sua origem enquanto o WebView atualizava sua própria viewport. Além disso, a animação CSS anterior rodava apenas ao entrar no estado expandido. Ao trocar do painel para o chat, ambos os estados já estavam expandidos e as dimensões mudavam de uma vez.
4. No Windows, a janela e o WebView agora usam uma área fixa de até 520 × 340 px lógicos. O CSS interpola a largura e altura da ilha visível entre faixa, painel e chat. Durante a transição o recorte nativo é liberado para evitar cortar a animação. Ao final, ele acompanha o tamanho do estado de destino para liberar os cliques ao redor.
5. A abertura direta usa a mesma transição do React. O comando do atalho encaminha o evento sem redimensionar a janela antes.

**Validação.** No WebView2 do app em execução, as três rotas (faixa para painel, painel para chat e abertura direta pelo comando do atalho) apresentaram dimensões intermediárias em múltiplos quadros, com viewport de 520 × 340 px e centro horizontal fixo. A região nativa do chat, medida após a transição, tinha 440 px de largura e margem de 40 px em cada lado. O comando do atalho foi acionado diretamente no teste, sem simular as teclas físicas.

**Código relacionado.** [Geometria da janela no Tauri](../src-tauri/src/ilha.rs), [sequência de abertura no React](../src/ilha/IlhaDoChat.tsx), [transições da ilha](../src/estilos/ilha.css) e [animação do mascote](../src/ilha/desenhoDoMascote.ts).

## Fundo claro atrás da estrela no Windows

**Sintoma e reprodução.** Aguarde a ilha entrar em repouso. Nas capturas do usuário apareceram cantos brancos e uma faixa clara com parte do título “Chat”. O usuário confirmou que a faixa reapareceu no desktop durante o recolhimento.

**Causa encontrada para os cantos.** A região nativa em repouso era retangular, embora a ilha desenhada pelo CSS tivesse os cantos inferiores arredondados.

**Faixa durante o recolhimento · em investigação.** O CSS encolhe a ilha de 248 para 56 px em 330 ms. Nesse intervalo o Windows mantém a região nativa da faixa compacta, pois `IlhaDoChat.tsx` só chama `alternar(false, false, true)` após aguardar as animações. A divergência de geometria está confirmada pelo código. A origem exata dos pixels claros ainda precisa ser reproduzida e medida no Windows. O texto “Chat” coincide com o título da janela nativa, o que indica uma possível exposição da superfície nativa enquanto o CSS já deixou aquela área transparente.

**Correção.** O fundo da janela da ilha agora tem alfa zero explícito na configuração do Tauri. No Windows, a região nativa em cada estado estável acompanha o topo reto e os cantos inferiores arredondados da ilha.

**Validação anterior.** O build e o `cargo check` passaram. O teste no Windows confirmou que a região final da estrela tem 56 px de largura, mantém o topo reto e exclui os cantos inferiores sem cortar o centro da base.

**Recorrência confirmada no desktop.** Em uma nova execução, foram capturados 73 quadros da tela e medida a região nativa em cada amostra. A faixa clara com parte do título apareceu em vários quadros com o recorte ainda em 248 px e sumiu no primeiro quadro amostrado com o recorte de 56 px. Remover o estilo de barra de título da janela não eliminou o problema.

**Correção durante a transição.** O Windows recebe a largura, a altura e o raio correntes da ilha durante o movimento, com uma única atualização em voo. Uma superfície da mesma cor da ilha cobre os pixels que o recorte ainda pode expor entre dois quadros de recolhimento. O recorte final continua sendo aplicado quando a estrela assenta.

**Validação da transição.** Em nova captura direta do desktop, com escala de 150%, a região nativa passou de 372 para 84 px físicos, com 11 larguras intermediárias medidas. A faixa branca e o texto “Chat” não apareceram nos quadros inspecionados. O build e o `cargo check` passaram. A sincronização passou a usar [recorteDaIlha.ts](../src/ilha/recorteDaIlha.ts) em todos os fluxos; ver a ocorrência abaixo.

## Mascote troca de tamanho de uma vez ao recolher o Painel

**Sintoma e reprodução.** Abra o Painel e clique em Recolher. O mascote grande desaparecia no primeiro quadro e o desenho compacto aparecia imediatamente, mesmo com a ilha ainda encolhendo.

**Causa e correção.** O Painel e a faixa montavam canvases separados. Agora o mesmo canvas permanece na ilha. Sua posição e largura são animadas junto com a superfície. Os controles do Painel e da faixa se alternam por opacidade e o grupo inativo fica fora da navegação por teclado.

**Validação.** No Chrome, o mesmo canvas manteve-se montado, passou por valores intermediários de altura na tela e largura e chegou de 78 a 46 px. Também foi observado o estado ocioso de 56 px com o mesmo canvas. O build e o `cargo check` passaram. [Componente da ilha](../src/ilha/IlhaDoChat.tsx) · [CSS da transição](../src/estilos/ilha.css).

## Barras e faixas claras durante as transições da ilha

**Ambiente e reprodução.** Segundo Cérebro no Windows, Tauri/WebView2. Passe o ponteiro sobre a estrela, abra o Painel, alterne entre Painel e Conversa e recolha de novo sobre outro aplicativo. O usuário relatou barras e superfícies brancas durante o movimento. A inspeção no desktop também reproduziu uma barra vertical no próprio Painel depois de abrir.

**Causa.** Durante as transições entre faixa, Painel e Conversa, o Rust removia o recorte do Windows e expunha a viewport inteira por até 350 ms. O recorte só voltava ao terminar a transição. O repouso tinha um caminho separado com medidas por quadro. A barra interna do Painel vinha de uma causa independente: a altura dos cartões somada ao espaçamento ultrapassava os 144 px disponíveis, incluindo o cabeçalho.

| Movimento | Tempo nominal | Sincronização |
| --- | --- | --- |
| Faixa, Painel e Conversa | 350 ms | Largura, altura, raio e posição/tamanho do mascote usam a mesma curva. O painel entra em 245 ms (65 ms de espera + 180 ms de fade), o conteúdo em 240 ms. Ao recolher, a faixa reaparece em 290 ms (120 ms + 170 ms). |
| Faixa para estrela | 330 ms, após 8 s de inatividade | Forma e opacidade do texto usam a mesma transição. O desenho do mascote acompanha a largura interpolada. |
| Estrela para faixa | 390 ms | Forma, texto e mascote seguem a expansão. A inversão usa o estado corrente da transição. |
| Cursores, indicadores, botões e progresso | 900 ms, 1,5 s, 150–180 ms e 400 ms, respectivamente | Revisão de código. São efeitos locais de visibilidade, cores ou preenchimento, sem ligação com a janela nativa. |
| Órbita e animações do grafo | Tempo decorrido por quadro | A rotação automática agora usa os mesmos segundos do quadro que o desenho, com limite de 50 ms por quadro para evitar saltos após pausas no render. |

**Correção.** O recorte nativo permanece ativo e acompanha largura, altura e raio a partir do elemento renderizado, com uma chamada em voo. Uma camada escura cobre a diferença entre a pintura do WebView e a atualização nativa. O foco usa `preventScroll`, a superfície externa usa `overflow: clip` e os indicadores de rolagem ficam transparentes enquanto a geometria muda. O Painel ganhou espaço interno para os cartões. [React](../src/ilha/IlhaDoChat.tsx) · [Observador do recorte](../src/ilha/recorteDaIlha.ts) · [CSS](../src/estilos/ilha.css) · [Tauri](../src-tauri/src/ilha.rs) · [Grafo](../src/grafo/cenaDoGrafo.ts).

**Validação.** No desktop a 150%, foram medidas larguras intermediárias na abertura do Painel e da Conversa, no retorno ao Painel, no recolhimento, no repouso, no despertar, na inversão com Esc e na abertura direta enviando Ctrl+Espaço pelo Windows. As medições concluídas permaneceram centralizadas e chegaram aos tamanhos esperados. Em execuções preliminares, houve leituras do recorte que falharam durante a atualização; nas capturas inspecionadas não apareceu uma janela sem recorte ou uma faixa branca. A captura do Painel com os cartões carregados ficou sem barra e a captura da abertura da Conversa mostrou o indicador oculto durante o movimento. `npm run build`, `cargo check` e `git diff --check` passaram. Movimento reduzido, outras escalas e plataformas e o comportamento visual do grafo em 120 Hz continuam pendentes de validação em execução.
