# REDESIGN-08 (parte final) — regressão e entrega sobre o vidro: plano

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development`, com
> **subagentes Claude** (o Codex deste ambiente escreve na árvore principal: não usar). Os passos
> usam `- [ ]`. Passos marcados **(controlador)** são do agente principal: navegador, servidor e
> medição ficam com quem segura a aba e o PID, nunca com dois agentes ao mesmo tempo.

**Objetivo:** corrigir os oito achados que o dono decidiu em 2026-12-10, conferir o visual final
(vidro) de ponta a ponta e deixar a entrega documentada, sem publicar nada.

**Arquitetura:** as correções são de classe e de variável CSS, mais duas funções puras novas
(rótulo da coluna da semana e "valor sem quebra"). Nenhuma dependência nova, nenhuma migration,
nenhum import novo na casca. As garantias são testes que varrem a fonte (Vitest, ambiente
`node`) e contas de contraste com `src/lib/theme/contraste.ts`, como na 09.

**Stack:** Next.js 16.4.3 (Turbopack), React 19, Tailwind v4 (`@container`), tailwind-merge 3,
next-themes, Vitest.

**Desenho:** `docs/superpowers/specs/2026-11-07-redesign-09-vidro-design.md` (§8, §10.1, §6.13) e
`docs/superpowers/specs/2026-11-06-08-regressao-e-entrega-design.md` (§3, §6, §7, §9). As decisões
da seção A vêm do pedido do dono de 2026-12-10 e estão copiadas abaixo.

**Worktree:** `C:/tmp/08-entrega-final`, branch `feat/redesign-08-entrega-final`, de `origin/main`
(`66ccda2`). Linha de base conferida: `test:run` **9.535 testes / 417 arquivos**, saída 0.

## Restrições globais

- Sem push, sem PR, sem merge em `main`, sem deploy. Commits só locais.
- Commit só depois de ver passarem, com o código de saída de cada um conferido:
  `npm run test:run -- --testTimeout=30000` · `npm run lint` · `npx tsc --noEmit` ·
  `npm run build` · `npm run perf:bundle`.
- Vitest no Windows: cwd `C:/tmp/08-entrega-final` (C maiúsculo) ou PowerShell. Com `/c/...` ou
  `c:\...` o `vi.mock` quebra ("cookies was called outside a request scope").
- Sem migration. Se uma decisão parecer exigir uma: parar e perguntar ao dono.
- Não editar `CLAUDE.md` nem `AGENTS.md`. `STATUS.md` **é** editado nesta etapa.
- Repositório público: nenhum valor em R$ real, nome de pessoa, banco ou categoria em teste,
  documento ou print versionado. Prints ficam fora do git.
- CRLF: `sed -i 's/\r$//' <arquivos>` antes de cada commit. `git checkout -- AGENTS.md` antes de
  cada commit (o `next dev` o reescreve).
- `rm` sempre com caminho literal.
- Orçamento: 250 KB gz por rota, sem exceção. Não subir o orçamento para esconder regressão.
- Valor em dinheiro **nunca** é truncado, nunca ganha reticências, nunca recebe `break-words`.
- O tamanho do número segue a largura **do cartão** (`@container`), **nunca a viewport**.
- Peso do número continua **600** (`font-semibold`).
- Calendário de treinos: nenhuma linguagem de cobrança (invariante 22 de Treinos).
- Invariante 91: nada novo importado pela casca (`floating-assistant.tsx`, `app-shell.tsx`,
  providers da raiz).
- Entre tarefas: tarefa revisada é preparada com `git add -A`; o diff da tarefa seguinte é
  `git diff` (árvore × índice). Depois de cada `git add -A`, o controlador grava
  `git diff --cached > <scratchpad>/08ef-tarefa-N.patch` (a worktree já foi apagada uma vez por
  fora nesta sessão).

## Foco da revisão

1. **Valor negativo de 8 dígitos** (pior caso: 8 dígitos inteiros "8", negativo) num `Indicador` ou `StatCard` de grade de
   duas colunas a 390 px → uma linha só, sem corte. A conta do Teste 1 inclui o sinal; a medição
   no navegador injeta o negativo.
2. **Olho fechado:** o "R$ ••••" mora no mesmo `<p>` do valor → continua numa linha, no mesmo
   degrau. O Teste 1 confere que a máscara está dentro do `<p>` com `whitespace-nowrap`.
3. **Tema trocado sem recarregar** (claro → escuro pelo botão) → a `<meta name="theme-color">`
   acompanha. O Teste 5 exige o `MutationObserver`; a conferência troca o tema na aba.
4. **Sidebar oculta** (`w-0`) com o assistente à esquerda → 16 px da janela; recolhida → 16 px da
   faixa de 76 px. O Teste 7 cobre os três estados.
5. **Dia da semana com quatro entradas e um descanso** → o nome acessível lista todas, inclusive
   as que a tela não mostra. O Teste 2 usa quatro entradas com descanso.

---

## Seção A — os oito achados

### Tarefa 1 (A1): o número do `Indicador` e do `StatCard` segue a largura do cartão

**Arquivos:**
- Criar: `src/components/shared/numero-do-cartao.ts` (zero imports)
- Modificar: `src/components/shared/painel/indicador.tsx`, `src/components/shared/stat-card.tsx`
- Teste: `src/lib/theme/numero-do-cartao.test.ts`

**Interfaces:**
- Produz: `TAMANHO_DO_NUMERO_DO_INDICADOR: string`, `TAMANHO_DO_NUMERO_DO_STATCARD: string`
  (escadas de classes literais), `COLUNA_DO_NUMERO = "@container/numero"`,
  `valorSemQuebra(valor: string): boolean` (verdadeiro quando o texto não tem espaço comum
  U+0020: dinheiro do `Intl` usa espaço inseparável, contagem e data também não têm espaço).

- [ ] **Passo 1 (controlador, navegador):** medir `K`, a largura em `em` do pior caso de 8 dígitos (negativo, todos "8")
  com `tabular-nums`, `font-weight: 600` e o tracking **mais largo** dos dois componentes
  (`-0.025em`), na fonte real da casca (Inter no Windows): um `<span>` de 100 px de fonte, copiado
  do `font-family` computado do número de um `Indicador`, `K = largura / 100`. Medir também a
  **coluna de texto mais estreita** de `Indicador` e `StatCard` em todas as rotas que os usam, a 390,
  768, 1280 e 1440 px, com a sidebar expandida e recolhida. Passar `K` (3 casas) e a coluna mínima
  ao implementador.
- [ ] **Passo 2: escrever o teste que falha.** `numero-do-cartao.test.ts`, com `K` e
  `FOLGA = 1.08` (folga para a fonte da Apple, que não se mede no Windows) escritos no teste, com a
  data e a fonte da medição num comentário:
  - lê as duas escadas e extrai o piso (`text-[Arem]`, sem prefixo) e os degraus
    (`@min-[Xrem]/numero:text-[Yrem]`);
  - `it("cada degrau cabe 8 dígitos com sinal no próprio limite")`: para todo degrau,
    `Y·16·K·FOLGA ≤ X·16`;
  - `it("degraus crescem com a largura")`: X e Y estritamente crescentes;
  - `it("topo do Indicador é 1,75rem e o do StatCard 1,5rem; piso ≥ 0,875rem")`;
  - `it("o piso cabe na coluna mais estreita medida")`: `piso·16·K·FOLGA ≤ COLUNA_MINIMA_PX`;
  - `it("valorSemQuebra")`: o pior caso de 8 dígitos (`piorCaso(8)`) → `true`; o valor de 1 real formatado pelo Intl (`piorCaso(1)`, com U+00A0) →
    `true`; `"3/5"` → `true`; `"15/12/2026"` → `true`; `"Beber água"` → `false`;
    `"15 dia(s)"` → `false`;
  - varredura de `indicador.tsx` (sem comentários): a coluna `min-w-0 flex-1` tem
    `COLUNA_DO_NUMERO`; os ramos `typeof valor === "string"` e `semDinheiro` usam
    `TAMANHO_DO_NUMERO_DO_INDICADOR`, nenhum tem `break-words`, e só o ramo de dinheiro tem
    `whitespace-nowrap`; a máscara `R$ ••••` fica dentro desse `<p>`; o `<p>` do número carrega
    `data-numero-do-cartao`; `INDICADOR_PEQUENO_NO_CELULAR` não muda mais tamanho de texto
    (nenhum `text-[` nem `.text-2xl`);
  - varredura de `stat-card.tsx`: a coluna tem `min-w-0 flex-1` e `COLUNA_DO_NUMERO`; o valor usa
    `TAMANHO_DO_NUMERO_DO_STATCARD`, `data-numero-do-cartao`, sem `break-words`, e
    `whitespace-nowrap` só quando `valorSemQuebra(value)`;
  - nenhum arquivo de `src/` (fora estes dois) sobrescreve o tamanho do número por viewport
    (`[&_.text-2xl]` ou `[&_[data-numero-do-cartao]]` com `sm:`/`max-sm:`/`md:`/`lg:`).
- [ ] **Passo 3:** rodar `npx vitest run src/lib/theme/numero-do-cartao.test.ts` → FALHA (o
  módulo não existe).
- [ ] **Passo 4: implementar.** Degraus: tamanhos `1rem`, `1.125rem`, `1.25rem`, `1.5rem`,
  `1.75rem` (o StatCard para em `1.5rem`). Limite de cada degrau:
  `X = Math.ceil((tamanho_px · K · 1.08) / 4) / 4` rem. Piso `1rem`; se a coluna mínima do Passo 1
  não couber `1rem`, piso `0.875rem`; se nem esse couber, **parar e relatar**. Classes escritas por
  inteiro no `.ts`, porque o Tailwind só enxerga o literal. `leading-[1.1]`, `font-semibold` e
  `tabular-nums` continuam; o tracking de cada componente continua o seu.
- [ ] **Passo 5:** teste verde; `npm run build` e conferir no CSS gerado
  (`.next/static/chunks/*.css`) que existe `@container numero (width >= …)` para **cada** degrau.
  Sem a regra, o número fica preso no piso sem nenhum teste acusar.
- [ ] **Passo 6 (controlador, navegador):** servidor de produção; em cada rota com `Indicador` ou
  `StatCard` (`/dashboard`, `/dashboard/financeiro`, `/relatorios`, `/faturas`, `/parcelamentos`,
  `/cartoes`, `/cartoes/meus`, `/cartoes/relatorios`, `/financeiro`, `/habitos`, `/estudos`,
  `/estudos/[id]`, `/ia/acoes`, `/ia/consumo`, `/nutricao`, `/nutricao/configuracoes`,
  `/nutricao/diario`, `/nutricao/medidas`, `/nutricao/relatorios`), a 390/768/1280/1440, com a
  sidebar expandida e recolhida, nos dois temas: injetar o pior caso de 8 dígitos em todo
  `[data-numero-do-cartao]` (só no DOM; o valor não vai a teste, documento nem print) e exigir
  `scrollWidth ≤ clientWidth` e altura de uma linha. Repetir com o olho fechado. Registrar antes ×
  depois (tamanho e linhas) de `/cartoes/relatorios`, `/faturas`, `/parcelamentos` a 1280 px e do
  `StatCard` de `/dashboard/financeiro` a 1280 px.
- [ ] **Passo 7:** `git add -A` e patch no scratchpad.

### Tarefa 2 (A2): o nome do treino no calendário em até duas linhas

**Arquivos:**
- Modificar: `src/components/training/rotulos-do-calendario.ts`,
  `src/app/(app)/treinos/calendario/calendar-client.tsx`
- Teste: `src/components/training/rotulos-do-calendario.test.ts` (acrescentar) e
  `src/components/training/calendario-nome-visivel.test.ts` (novo, varredura)

**Interfaces:**
- Produz: `rotuloDaColunaDaSemana(date: string, hoje: string, entradas: { entryKind: string;
  scheduledDate: string; status: ScheduleStatus; nome: string }[]): string`, no mesmo formato de
  `rotuloDaCelulaDoMes`, sem o sufixo ". Adicionar treino" (a coluna não é botão).

- [ ] **Passo 1 (controlador):** medir a 1280 px em qual vista (semana ou mês) e quantos
  caracteres do nome aparecem hoje. Esse é o "antes".
- [ ] **Passo 2: testes que falham.**
  - `rotuloDaColunaDaSemana(HOJE, HOJE, [])` →
    `"Domingo, 11 de outubro de 2026 (hoje) · nada planejado"`;
  - com quatro entradas (três treinos de status diferentes e um descanso), o texto lista **as
    quatro**, cada treino como `"<nome>: <status em minúsculas>"` e o descanso como `"descanso"`,
    unidas por `" · "`;
  - o texto não contém nenhuma palavra do vocabulário proibido que os testes de Treinos já usam
    (reusar a lista existente, não escrever uma nova);
  - varredura de `calendar-client.tsx`: o nome em `DraggableEntry` (treino e descanso) e no chip do
    mês usa `line-clamp-2` e `break-words`, sem `truncate`; o chip do mês alinha por `items-start`;
    o `aria-label` do `DayColumn` chama `rotuloDaColunaDaSemana` com as entradas do dia.
- [ ] **Passo 3:** rodar os dois testes → FALHA.
- [ ] **Passo 4: implementar.** `DayColumn` recebe `entradas` (as mesmas de `day.entries`, com
  `nome` de `nomeNoCalendario` e a troca entre parênteses, como o mês já faz). O `title` do chip
  continua.
- [ ] **Passo 5:** testes verdes.
- [ ] **Passo 6 (controlador):** a 1280 px, o nome aparece em até duas linhas nas duas vistas, nos
  dois temas; o leitor de tela (árvore de acessibilidade pela extensão) lê o nome completo na
  coluna e na célula. Registrar o depois.
- [ ] **Passo 7:** `git add -A` e patch.

### Tarefa 3 (A3): bordas de estado medidas a 3:1

**Arquivos:**
- Modificar (só o que a medição reprovar): `src/app/(app)/treinos/historico/history-client.tsx`
  (`selected && "border-primary/60"`, `date === hoje && "border-primary/60"`),
  `src/app/(app)/treinos/calendario/calendar-client.tsx` (`STATUS_STYLES.hoje`, `DayColumn` com
  `isToday`, célula do mês com `date === hoje`)
- Teste: `src/lib/theme/bordas-de-estado.test.ts` (novo); ajustar as regex de
  `src/lib/theme/modulos-vidro.test.ts` que fixam as classes alteradas

**Classificação decidida pela leitura do código (a medição confirma ou derruba):**

| Ocorrência | Superfície onde pousa | Classe |
| --- | --- | --- |
| Dieta `border-primary/30` (5 cartões: compras, diário, receitas, refeições, despensa) | `Card` (vidro) sobre a névoa | **decoração**: o texto do próprio cartão diz a situação (o teste da 09-F já fixa isso) |
| Histórico, linha selecionada `/60` | `MATERIAL_CARTAO` na névoa ou `MATERIAL_LADRILHO` dentro de `Card` | **estado** (como a seleção da 09-F) |
| Histórico, dia de hoje `/60` | célula transparente dentro de `Card` | **estado** |
| Calendário, hoje `/50` (coluna da semana, célula do mês, chip `hoje`) | coluna e célula direto na névoa; chip sobre a célula | **estado** |

- [ ] **Passo 1: teste que falha.** Com `compor`/`contraste` e os tokens de `ler-tokens.ts`: a
  borda é `primary` no alfa da classe, composta sobre a superfície da tabela (vidro sobre a
  base **e** sobre o centro de cada mancha; ladrilho sobre o vidro; névoa aberta em cada mancha),
  e o contraste é contra essa mesma superfície. Para cada ocorrência de **estado**, nos dois temas,
  no pior ponto: `≥ 3`. Para as de **decoração**, o teste registra o valor medido e afirma a
  classificação (o texto dentro do cartão), sem exigir 3:1.
- [ ] **Passo 2:** rodar → FALHA nas de estado abaixo de 3:1.
- [ ] **Passo 3:** trocar só as de estado reprovadas para `border-primary/75` (a régua da 09-F).
  As de decoração não mudam.
- [ ] **Passo 4:** testes verdes (inclusive `modulos-vidro.test.ts` ajustado).
- [ ] **Passo 5:** `git add -A` e patch. Os valores medidos (antes e depois, por tema) vão para o
  relatório da tarefa.

### Tarefa 4 (A4): a sidebar recolhida ao recarregar — investigação primeiro

Fato já conferido no código: o estado **já é cookie** (`SIDEBAR_COOKIE = "yuri:sidebar-collapsed"`,
gravado com `path=/; max-age=31536000; samesite=lax` em `app-shell.tsx` e lido no servidor em
`(app)/layout.tsx`). O `RequestCookies` do Next lê o nome com `:` sem problema (conferido em node).
A hipótese "o estado lê `localStorage` só no cliente" está **descartada**.

- [ ] **Passo 1 (controlador, `superpowers:systematic-debugging`):** no build de produção, em
  1280 px: clicar "Recolher", conferir `document.cookie`, recarregar e medir a largura do `<aside>`;
  buscar o HTML da rota com `fetch(location.href)` e ler a classe do `<aside>` que o **servidor**
  devolveu. Repetir em outra rota e depois de navegar pelo cliente.
- [ ] **Passo 2 (controlador):** reproduzir o método da 09-C (cookie gravado à mão, sem `path=/`,
  a partir de uma rota aninhada; e a chave em `localStorage`) para saber se a observação de então
  foi artefato da medição.
- [ ] **Passo 3:** ramificar pela causa encontrada:
  - **Sem defeito no app** (o botão persiste): nenhuma mudança de comportamento. Teste de varredura
    `src/lib/theme/sidebar-persistente.test.ts`: o `layout.tsx` lê `SIDEBAR_COOKIE` e
    `SIDEBAR_HIDDEN_COOKIE` importados de `app-shell.tsx` (nunca literal repetido), e os dois
    `document.cookie` gravam `path=/` e `max-age`. Registrar a causa da observação da 09-C.
  - **Com defeito:** teste que falha pela causa, correção mínima nela, sem dependência nova e sem
    import novo na casca. Se a correção pedir mudança de arquitetura, parar e relatar.
- [ ] **Passo 4:** `git add -A` e patch.

### Tarefa 5 (A5): `themeColor` com a cor da névoa

O tema é escolhido no app (`defaultTheme="dark"`, `enableSystem={false}`): o par por
`prefers-color-scheme` vale até a hidratação, e depois quem manda é o tema resolvido.

**Arquivos:**
- Modificar: `src/app/layout.tsx`, `src/components/providers/theme-provider.tsx`
- Teste: `src/lib/theme/cor-do-tema.test.ts` (novo)

**Decisão de cor:** `--fog-base` de cada tema (`#e8ecf3` claro, `#0a0c11` escuro, `TOKENS.md` §3 e
§4). É a cor que preenche o topo e as bordas da névoa; as manchas variam com a largura, e a meta só
aceita uma cor.

- [ ] **Passo 1: teste que falha.**
  - `layout.tsx`: `export const viewport` mantém `viewportFit: "cover"` e ganha `themeColor` com
    exatamente dois itens, `(prefers-color-scheme: light)` e `(prefers-color-scheme: dark)`, cujas
    cores são iguais a `--fog-base` de `claro` e de `escuro` lidos de `globals.css` (por
    `ler-tokens.ts`, nunca um literal só no teste);
  - `theme-provider.tsx`: continua importando só `react` e `next-themes`; tem um
    `MutationObserver` sobre `document.documentElement` com `attributeFilter: ["class"]`, lê
    `--fog-base` por `getComputedStyle(document.documentElement)`, escreve `content` em **todas**
    as `meta[name="theme-color"]`, sincroniza uma vez ao montar e chama `disconnect` na limpeza.
- [ ] **Passo 2:** rodar → FALHA.
- [ ] **Passo 3:** implementar. Ler a cor do CSS (e não de uma constante) mantém a meta presa ao
  token sem import novo. Valor vazio não escreve nada.
- [ ] **Passo 4:** teste verde.
- [ ] **Passo 5 (controlador):** no HTML servido há duas `<meta name="theme-color">`; trocar o tema
  pelo botão muda o `content` das duas. O dono confere no iPhone (Tarefa 13).
- [ ] **Passo 6:** `git add -A` e patch.

### Tarefa 6 (A6): o tom secundário do chat segue o fundo onde o texto é desenhado

**Fato medido na leitura:** o texto reprovado em `/ia` é a descrição do estado vazio ("Pergunte
qualquer coisa — eu consulto…"), `text-muted-foreground` do `EmptyState` com `bg-transparent`,
direto na névoa. No painel, a `FraseDeGasto` usa `text-muted-on-fog` sobre a superfície de
sobreposição.

**Arquivos:**
- Modificar: `src/components/ai/chat-client.tsx` (`ChatView`),
  `src/components/ai/vazio-da-conversa.tsx`
- Teste: `src/lib/theme/chat-tom.test.ts` (novo)

**Interfaces:**
- Produz: a variável CSS `--chat-secundario`, definida na raiz da `ChatView`:
  `compacto ? "[--chat-secundario:var(--muted-foreground)]" : "[--chat-secundario:var(--muted-on-fog)]"`.

- [ ] **Passo 1: teste que falha.**
  - a raiz da `ChatView` tem o ternário `compacto ?` com os dois ramos acima;
  - os textos secundários desenhados no fundo da própria `ChatView` (linha dos especialistas,
    "escrevendo…", "Cancelada…", aviso de "Cruzar módulos", "Enter envia…", `FraseDeGasto`) usam
    `text-(--chat-secundario)`; `FraseDeGasto` recebe a classe por `className` (o `cn` a deixa
    vencer `text-muted-on-fog`: provar chamando `cn` no teste);
  - `VazioDaConversa` passa `[&_p]:text-(--chat-secundario)` ao `EmptyState`;
  - exceções declaradas, que **não** mudam porque o fundo delas é vidro ou ladrilho nos dois
    lugares: a descrição dos atalhos (dentro de `Button` `outline`) e o placeholder do campo
    (dentro do ladrilho do compositor);
  - contas: `muted-on-fog` sobre cada mancha e sobre `fog-base` (`/ia`) e `muted-foreground` sobre
    `popover-solid` e `glass-strong` composto sobre a base (painel), nos dois temas, ≥ 4,5.
- [ ] **Passo 2:** rodar → FALHA.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** teste verde.
- [ ] **Passo 5 (controlador):** medir no navegador, em `/ia` e no painel, nos dois temas, o
  contraste de cada texto secundário da conversa vazia e de uma conversa com resposta (cor
  computada contra o fundo composto até a névoa): todos ≥ 4,5. Registrar antes × depois.
- [ ] **Passo 6:** `git add -A` e patch.

### Tarefa 7 (A7): o assistente à esquerda fica a 16 px da borda da sidebar

**Arquivos:**
- Modificar: `src/components/layout/app-shell.tsx`, `src/components/ai/floating-assistant.tsx`
- Teste: `src/lib/theme/casca-vidro.test.ts`, `src/lib/theme/barra-acoes.test.ts` (atualizar)

**Interfaces:**
- Produz: `--largura-da-sidebar` na raiz da `AppShell`: `hidden` → `0px`, `collapsed` →
  `4.75rem`, senão `16rem` (os mesmos valores de `w-0`, `w-[4.75rem]` e `w-64` da sidebar).

- [ ] **Passo 1: testes que falham.**
  - `app-shell.tsx`: a raiz define `--largura-da-sidebar` nos três ramos, e cada valor bate com a
    largura do ramo correspondente em `sidebar.tsx` (ler os dois arquivos e comparar);
  - `floating-assistant.tsx`, botão: ramo `direita` continua `lg:right-4`; ramo `esquerda` é
    `lg:left-[calc(env(safe-area-inset-left,0px)+var(--largura-da-sidebar,0px)+1rem)]` e não tem
    mais `lg:left-4`; nenhum ramo tem `left-*`/`right-*` sem `lg:`;
  - envoltório do painel: `--assistente-esquerda` vale o mesmo `calc(...)` no ramo `esquerda`;
    `--assistente-direita:1rem` no outro (sem mudança);
  - nenhum import novo em `floating-assistant.tsx` nem em `app-shell.tsx`.
- [ ] **Passo 2:** rodar → FALHA.
- [ ] **Passo 3:** implementar. Sem transição no `left`: ela trocaria a `transition-property` da
  `PRESSAO` e o botão perderia a mola.
- [ ] **Passo 4:** testes verdes.
- [ ] **Passo 5 (controlador):** a 1280 e 1440 px, com o canto esquerdo ligado: sidebar expandida,
  recolhida e oculta → a borda esquerda do botão fica a 16 px da borda direita da sidebar (ou da
  janela, oculta) e "Recolher"/"Expandir" recebe o clique. Canto direito idêntico ao de antes.
  Devolver a preferência `floating_corner` ao valor original.
- [ ] **Passo 6:** `git add -A` e patch.

### Tarefa 8 (A8): gavetas laterais respeitam o recorte na paisagem

**Arquivos:**
- Modificar: `src/components/ui/sheet.tsx`
- Teste: o arquivo que já cobre `data-[side=bottom]:pb-[env(safe-area-inset-bottom)]` (localizar
  com `grep -rln "safe-area-inset-bottom" src/lib/theme`)

- [ ] **Passo 1: teste que falha.** A base do `SheetContent` tem
  `data-[side=left]:pl-[env(safe-area-inset-left)]` e
  `data-[side=right]:pr-[env(safe-area-inset-right)]`; `cn(base, "w-72 gap-0 p-0")` (o chamador do
  menu do celular) mantém as duas; nenhum chamador de `SheetContent` lateral põe `pl-*`/`pr-*` com
  `data-[side=…]` que as anule.
- [ ] **Passo 2:** rodar → FALHA.
- [ ] **Passo 3:** implementar, igual à do `side="bottom"` da 09-G.
- [ ] **Passo 4:** teste verde.
- [ ] **Passo 5:** `git add -A` e patch.

### Checkpoint A (controlador)

- [ ] Os cinco comandos, com o código de saída de cada um. `git checkout -- AGENTS.md`; CRLF
  normalizado nos arquivos tocados; `git diff --cached --stat` relido.
- [ ] Commit local: `feat(redesign): 08 final — achados A1 a A8 sobre o vidro` (com este plano).

---

## Seção B — regressão sobre o visual final

### Tarefa 9 (controlador): varredura de todas as rotas

**Método:** `npm run build` e `next start -p <porta livre>` (anotar o PID). Chrome do dono pela
extensão, aba **em primeiro plano**, harness de iframes da mesma origem, tema forçado pela classe
do `<html>` do iframe, chamadas com `Promise.race(…, 38 s)`. Larguras 390, 768, 1280 e 1440; zoom
de 200% simulado com 640 px (1280 a 200%) e 720 px (1440 a 200%).

- [ ] **Passo 1:** listar as rotas autenticadas a partir de `find "src/app/(app)" -name page.tsx`
  (66 hoje; conferir). Rotas com `[id]` usam um id real tirado da própria listagem, nunca escrito em
  documento.
- [ ] **Passo 2: varredura do DOM** em cada rota × 6 larguras × 2 temas, com um script único que
  devolve, por combinação: rolagem horizontal (`scrollWidth > clientWidth` no `<html>`); número de
  `<h1>` e saltos de nível de título; elementos `sticky` dentro do `<main>` com `top` computado
  abaixo de 64 px; abaixo de `lg`, no fim da página, controles cobertos pela barra de ações;
  controles cujo retângulo sai do pai com `overflow` recortado ou da janela; `[data-numero-do-cartao]`
  com mais de uma linha ou `scrollWidth > clientWidth`.
- [ ] **Passo 3: folhas visuais** (primeira dobra, 4 larguras lado a lado, por tema): as rotas
  tocadas pela seção A, as que a varredura marcar, as três abaixo e uma rota por módulo. As demais
  ficam conferidas só pelo DOM, e o relatório diz isso.
- [ ] **Passo 4: as três rotas que a 09-F não abriu, pelo fluxo normal:**
  - `/treinos/exercicios/[id]`: pelo link da ficha do exercício (achar o caminho na interface; se
    não houver link, abrir pela URL com o id da listagem e registrar que não há caminho);
  - `/treinos/sessao/preparar`: escolher um treino **não planejado para hoje**;
  - `/treinos/sessao/revisar`: iniciar a sessão, ir a "Finalizar" e conferir a revisão. Depois,
    **"Descartar"** pelo próprio app (`abandonSession` com `mode: "descartar"` apaga a sessão em
    cascade e devolve o hábito ao histórico). Conferir em `/treinos/historico` que nada ficou.
    Nenhuma sessão termina sem desfecho.
- [ ] **Passo 5: teclado.** Na aba real (1280 px ou mais): Tab de ponta a ponta na casca (pular
  para o conteúdo → sidebar → header → conteúdo → barra), foco visível em cada parada (outline
  computado diferente de `none`); três fluxos sem gravar nada: **lançar** (abrir "Novo lançamento"
  pelo teclado, percorrer até o botão de salvar sem acioná-lo, Esc), **buscar** (Ctrl+K, digitar,
  setas, Enter navega), **assistente** (Ctrl+I, foco dentro do painel, Esc). Depois de fechar
  diálogo e gaveta, o foco volta ao gatilho.
- [ ] **Passo 6: arraste.** Listar os pontos com arraste (`grep -rn "useDraggable\|useSortable"
  src`) e conferir, em cada um, a alternativa sem arrastar (botão, menu ou teclado). Onde não
  houver: pendência com a razão (criar uma ação nova é funcionalidade, não regressão).
- [ ] **Passo 7: contraste.** Nas folhas do Passo 3, medir texto e borda de estado fora dos testes:
  cor computada contra o fundo composto até `--fog-base` e, quando o texto pousa direto na névoa,
  contra o centro de cada mancha. Texto < 4,5:1 (3:1 se grande) e borda de estado < 3:1 viram
  achado. `DIVIDA_NA_NEVOA` conhecida não conta.
- [ ] **Passo 8: defeito novo.** Local e de baixo risco → uma tarefa de subagente por defeito, no
  molde da seção A (teste de varredura que falha, correção, verde, `git add -A`, patch). Os demais
  → pendência com a razão, no relatório e em `VIDRO-MEDICOES.md`.
- [ ] **Passo 9:** parar o `next start` pelo PID anotado. Devolver tema, olho, cookies da sidebar e
  preferência do assistente aos valores do início.

### Checkpoint B (controlador)

- [ ] Se houve correção: os cinco comandos, CRLF, `AGENTS.md`, commit
  `fix(redesign): 08 final — defeitos achados na regressão`.

---

## Seção C — entrega

### Tarefa 10: medições do "agora" e `VIDRO-MEDICOES.md`

**Arquivos:** `docs/redesign/VIDRO-MEDICOES.md` (seção nova no fim)

- [ ] **Passo 1 (controlador):** rodar de verdade `npm run test:run -- --testTimeout=30000`,
  `npm run build` e `npm run perf:bundle` na ponta, e tirar do mesmo `.next` a lista completa das
  rotas pela conta do script (mediana, máximo e rota do máximo, número de rotas).
- [ ] **Passo 2:** escrever a seção "REDESIGN-08 (parte final) — regressão e entrega sobre o
  vidro (2026-12-10)": método; tabela de desempenho com três colunas:
  - **antes do redesign**: `AUDITORIA.md` §1 (mediana 213,9 KB; máximo 281,6 KB em
    `/(app)/configuracoes`; 68 rotas; 3.738 testes em 185 arquivos);
  - **antes do vidro**: `VIDRO-MEDICOES.md` "antes" da 09-A, base `2fa0e01` (mediana 203,0 KB;
    máximo 226,4 KB em `/(app)/todo`; 71 rotas; 8.285 testes em 368 arquivos);
  - **agora**: o que o Passo 1 medir.
  Depois: o antes e depois de cada achado da seção A, a regressão (o que foi conferido pelo DOM e o
  que teve folha visual) e as pendências.

### Tarefa 11: `TOKENS.md`, `REVERSAO.md`, `STATUS.md`, `PLANO.md`

**Arquivos:** os quatro em `docs/redesign/`. Edição pontual: ler antes, nunca sobrescrever.

- [ ] **`TOKENS.md`** (09-D, "Peças do painel"): o número do indicador fica em **600**; a spec
  citava 650 e o código não muda (D-nn da seção abaixo). Acrescentar a escada de tamanho do número
  (Tarefa 1), a cor do `themeColor` (Tarefa 5) e a variável `--chat-secundario` (Tarefa 6).
- [ ] **`REVERSAO.md`:** seção nova "Reverter o vidro (#68, #69) e esta etapa". Ordem: **esta
  etapa → #69 → #68**, cada uma por PR com `git revert -m 1 <merge>`, porque esta etapa edita a
  mesma linha `export const viewport` que a #69 criou, e a #69 se apoia na casca da #68. O que não
  se reverte sozinho: `viewport-fit=cover` (reverter só a #69 com esta etapa ainda em `main`
  conflita na linha do `viewport`, e a resolução manual tem de manter o `themeColor`); as
  preferências do assistente no banco (`floating_corner`, `floating_hidden`) já existiam antes da
  09 e continuam valendo; os cookies `yuri:sidebar-*` ficam no navegador. Nenhuma migration nas três.
- [ ] **`STATUS.md`:** cabeçalho atualizado (2026-12-10; 09 ✅ pelos PRs #68 `8389279` e #69
  `a1bda0d`; 08 final ✅ local, sem push; **o redesign está fechado**); seção da 09 (A a G) e
  seção desta etapa; "Próximo passo" = publicação a pedido do dono. Decisões a partir da **D75**:
  - D75: o vidro substitui a direção da 01-B em tipografia, raio, fundo e banner (2026-11-07);
  - D76: o vidro vem antes da regressão e da entrega da 08 (2026-11-07);
  - D77: a barra de ações do celular entra (09-G) e revoga em parte a D65;
  - D78: o dono delegou as decisões dos achados em 2026-12-10;
  - D79–D86: uma por achado A1–A8, cada uma com o custo;
  - D87: ficam como estão, com registro: header sobre foto clara no escuro (opção A do dono),
    `DIVIDA_NA_NEVOA` (o teste segue impedindo uso novo) e os ~72 px da sessão de treino no celular.
- [ ] **`PLANO.md`:** 09 ✅ e 08 (parte final) ✅.
- [ ] **Checkpoint C (controlador):** os cinco comandos, CRLF, `AGENTS.md`, commit
  `docs(redesign): 08 final — medições, reversão e fechamento`.

---

## Seção D — revisão e conferência do dono

### Tarefa 12: revisão final independente

- [ ] Um subagente que não participou: lê este plano, o pedido e
  `git diff origin/main...HEAD`, e procura defeito de correção, regra do `CLAUDE.md` quebrada e
  garantia que o teste não prova. Achados ranqueados.
- [ ] Uma rodada de correção (subagente por achado aceito, no molde da seção A) e uma re-revisão
  restrita a essas correções. Os cinco comandos e commit
  `fix(redesign): 08 final — revisão final`.

### Tarefa 13 (controlador): iPhone do dono

- [ ] `next start -H 0.0.0.0 -p <porta>` na rede local (anotar o PID), endereço `http://<IP>:<porta>`
  entregue ao dono com o roteiro: `themeColor` nos dois temas (inclusive trocando o tema pelo
  botão), gavetas laterais na paisagem (menu do celular, navegação de módulo, detalhe de tarefa),
  barra de ações, e as telas da seção A (indicadores, calendário de treinos, chat em `/ia` e no
  painel).
- [ ] Resposta do dono registrada em `VIDRO-MEDICOES.md` e `STATUS.md` (commit de docs, com os
  cinco comandos). Parar o servidor pelo PID.

## Relatório final

O que mudou por arquivo; cada achado com antes e depois medidos; a tabela de desempenho; o que a
regressão achou e o que foi corrigido; o que não pôde ser verificado e por quê; as decisões e o
custo de cada uma; o estado dos commits locais, esperando o pedido de publicação.
