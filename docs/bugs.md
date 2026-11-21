# Registro de bugs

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
