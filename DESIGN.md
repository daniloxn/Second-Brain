---
name: Segundo Cérebro
description: App desktop pessoal de notas, tarefas e projetos. Cinza neutro escuro, sem matiz, com acento em cinza claro.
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
  concluido: "#c4c4c9"
  erro: "#e8837a"
typography:
  titulo-da-pagina:
    fontFamily: "Manrope Variable, system-ui, sans-serif"
    fontSize: "clamp(28px, 3vw, 38px)"
    fontWeight: 600
    letterSpacing: "-0.04em"
  titulo-de-painel:
    fontFamily: "Manrope Variable, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
  corpo:
    fontFamily: "DM Sans Variable, system-ui, sans-serif"
    fontSize: "14px"
    lineHeight: 1.5
  apoio:
    fontFamily: "DM Sans Variable, system-ui, sans-serif"
    fontSize: "10px"
rounded:
  sm: "6px"
  md: "10px"
  painel: "15px"
  captura: "18px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
---

# Design do Segundo Cérebro

Fonte de verdade visual do app. Valores de cor ficam em `src/estilos/base.css`; mudou lá, atualize aqui.

## Overview

A estrutura vem do `nexo-dashboard.html` gerado pelo GPT e aprovado pelo Dan: barra lateral com texto, cabeçalho de página com rótulo, cartões de número, painéis arredondados e lista com linhas finas. **Só as cores mudaram**: o roxo, o ciano e o laranja saíram, e a paleta virou cinza neutro escuro, sem matiz.

## Colors

| Papel | Token CSS | Valor |
|---|---|---|
| Fundo da janela | `--color-background` | `#0e0e0f` |
| Painéis e cartões | `--color-card` | `#161617` |
| Superfície elevada | `--color-muted` | `#1e1e20` |
| Bordas de 1px | `--color-border` | `#272729` |
| Texto | `--color-foreground` | `#f2f2f3` |
| Texto secundário | `--color-muted-foreground` | `#9b9ba0` |
| Texto discreto | `--color-subtle` | `#6f6f75` |
| Acento (botão principal, foco, progresso) | `--color-primary` | `#d9d9dd` |
| Texto sobre acento | `--color-on-primary` | `#121213` |
| Concluído | `--color-success` | `#c4c4c9` |
| Erro e atraso | `--color-destructive` | `#e8837a` |

Regras: nenhum matiz além do vermelho suave de erro/atraso. Realces usam branco com transparência (`rgba(255,255,255,.05–.09)`). Sem gradientes coloridos, sem brilho (glow) e sem estrelinhas de fundo. No grafo, cada constelação é um tom de cinza.

## Typography

- Títulos de página e de painel: **Manrope** (variável), peso 600, tracking negativo.
- Corpo e interface: **DM Sans** (variável). Ambas instaladas via `@fontsource-variable`, sem rede.
- Rótulo de página: 10px, maiúsculas, tracking 0.15em, com um traço de 17px antes.
- Números dos cartões: Manrope 23px; texto de apoio 10–12px.

## Layout

- Barra lateral de 244px: marca, botão do espaço (nome do cofre), título "Seu espaço", seções, cartão "Seu agente" e perfil. Abaixo de 760px vira só ícones (70px).
- Topo com a trilha "Seu espaço / Seção". Ações gerais (atualizar, trocar cofre, mostrar pastas) ficam em Configurações.
- Conteúdo com margem de 44px e largura máxima de 1352px (`.pagina`).
- Toda página começa com `CabecalhoDaPagina`: rótulo, título, frase e uma ação à direita.

## Elevation & Depth

Plano. Profundidade vem só da diferença entre fundo, painel e superfície elevada, mais borda de 1px. Sem sombras coloridas.

## Shapes

Painéis 15px, captura rápida 18px, cartões de número 13px, botões 9px, chips 7px, caixas de tarefa 5px.

## Components

- **Botão de ação** (`.botao-acao`): fundo `--color-primary`, texto escuro, 11px, peso 700. Um por página.
- **Botão secundário** (`.botao-secundario`): borda `#333336`, texto claro.
- **Filtros** (`BarraDeFiltros`): chips de 11px com contagem; ativo = fundo branco 9%. Busca à direita.
- **Cartões de número** (`CartoesDeNumero`): rótulo, ícone neutro, valor grande, nota.
- **Painel** (`.painel`): fundo `--color-card`, borda 1px, título + link discreto à direita.
- **Linha de tarefa**: caixa quadrada de 16px, título, ponto de prioridade, etiquetas cinza, prazo à direita.
- **Cartão de nota / de projeto**: grade fluida, borda 1px, título em Manrope; projeto mostra descrição, barra de progresso de 4px e "Abrir projeto →".
- **Duas colunas**: página principal + coluna lateral de painéis (Tarefas, Notas, Segredos, Agente).

## Do's and Don'ts

- Faça: manter a estrutura do HTML aprovado e trocar só cores.
- Faça: textos em português, estados vazios que dizem o que fazer.
- Não faça: roxo, azul, ciano, laranja, gradiente colorido, brilho ou estrelas decorativas.
- Não invente dado: o que o app não tem (Caixa de entrada, data de atualização de projeto e de nota) não aparece.

## Estado por página

| Página | Estado |
|---|---|
| Visão geral, barra lateral, topo | Aprovado |
| Tarefas, Notas, Projetos, Segredos, Agente, Resumo, Arquivos, Configurações, Grafo | Aprovado |
| Nota aberta (editor), tela inicial de escolher cofre, ilha do agente | Só trocaram de cor; layout antigo |

## Decisões em aberto

- Nome "Dan" na saudação e no perfil está fixo em `src/visaogeral/regrasDaVisaoGeral.ts`.
- Notas e projetos não guardam data de atualização; por isso não há "atualizado ontem" nem "volte de onde parou".
- O progresso do projeto conta tarefas com tag ou origem igual ao nome do projeto.
- Sem Caixa de entrada nem "Sua semana" em Tarefas: faltam dados ou funções.
- O chat do agente vive na ilha, não dentro da página Agente.

## Ilha do agente

- Recolhida, a ilha mede 248 × 36 px lógicos, com o mascote à esquerda e os indicadores à direita.
- Ao abrir, a ilha mantém o centro no topo e mostra um painel de até 520 × 144 px lógicos, com o mascote à esquerda e cartões compactos de Tarefas de hoje, Projetos e Notas. Cada cartão abre a seção correspondente.
- A barra superior alterna entre Painel e Conversa e dá acesso às configurações e ao botão de recolher. A conversa ocupa até 440 × 340 px lógicos.
- Depois de 8 segundos sem interação, a ilha recolhida encolhe para uma aba de 56 × 22 px lógicos com uma estrela prateada de quatro pontas. O brilho faz parte da ilustração de repouso. O ponteiro ou o foco pela tecla Tab restaura a faixa.
