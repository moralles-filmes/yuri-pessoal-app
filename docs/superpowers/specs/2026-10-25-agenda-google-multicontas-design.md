# Agenda — várias contas Google na mesma agenda

> Desenho aprovado para planejamento em 2026-10-25. Tarefa avulsa (o projeto está em
> manutenção/iteração), branch `feat/agenda-google-multicontas`.

## 1. Intenção

O dono tem contas Google separadas — pessoal, trabalho e outras — e quer **ver todos os
compromissos num lugar só**, na agenda do sistema (`/agenda`), sem abrir cada conta.

Hoje o sistema liga **uma** conta Google por usuário (`google_integrations`, `unique (user_id)`).
Essa conta é a origem do que a agenda puxa, o destino do que a agenda empurra, e também o
destino do envio do TO-DO (Fase 15) e de Treinos (17-F) e a conta citada na previsão da IA
(`calendar.criar_evento`, invariante 44 do módulo de IA).

## 2. O que o dono decidiu

1. **Quantas contas quiser**, cada uma conectada pelo login normal do Google.
2. **Só a agenda principal (`primary`) de cada conta.** Sem escolher agendas secundárias
   (Família, feriados, aniversários).
3. **Ao criar um compromisso pelo sistema, o dono escolhe em qual conta ele vai parar.**
4. **O mesmo compromisso presente em duas contas aparece UMA VEZ SÓ** na agenda do sistema
   (ex.: reunião do trabalho que também foi enviada ao e-mail pessoal).

O dono não corrigiu os palpites apresentados na conversa (cor por conta, edição volta para a
conta de origem, TO-DO/Treinos com conta escolhida, desconectar sem apagar no Google). Eles
entram abaixo como **decisão minha**, marcados assim.

## 3. Objetivos, não-objetivos e antiobjetivos

**Objetivos**
- Conectar, listar, renomear (apelido), recolorir e desconectar N contas Google.
- Uma única sincronização ("Sincronizar") que concilia **todas** as contas.
- Escolher a conta de destino ao criar um compromisso; uma **conta padrão** pré-selecionada.
- TO-DO e Treinos enviando para uma conta escolhida.
- Deduplicação entre contas: um compromisso = uma linha visível em **todo** o sistema.

**Não-objetivos (ficam de fora)**
- Agendas secundárias de cada conta.
- Sincronização automática por Cron ou push do Google (webhook). Hoje é manual, continua manual.
- Mover um compromisso de uma conta para outra depois de criado.
- Cifrar os tokens OAuth (ver §10 — registrado como risco, não resolvido aqui).
- Outros provedores (Outlook, iCloud).

**Antiobjetivos (fracasso mesmo que funcione)**
- ⛔ **Compromisso duplicado** na agenda, na busca global, nas notificações ou na leitura da IA.
  A deduplicação não pode ser só visual na tela de `/agenda`: se a busca ou o sino contarem
  duas vezes, falhou.
- ⛔ **Editar ou excluir aqui alterar o evento na conta errada.** Um compromisso do trabalho
  nunca é escrito na conta pessoal, nem o contrário.
- ⛔ **Desconectar uma conta apagar algo no Google.**
- ⛔ **Uma conta com problema (token revogado, sem internet) derrubar a sincronização das
  outras**, ou derrubar a ação local (regra antiga: falha do Google nunca derruba a ação).
- ⛔ Token, refresh token ou corpo de resposta do Google chegando ao client ou a log/`last_error`.

## 4. Restrições do projeto que se aplicam

- RLS + FORCE RLS em toda tabela nova; `user_id` sempre de `authContext()`.
- **FK composta** `(x_id, user_id)` sempre que uma tabela apontar para outra do mesmo dono
  (invariante 23 da 17-F) — vale para tudo que referenciar a conta.
- Migration idempotente, aplicada via MCP; regenerar `src/types/supabase.ts` e **ler o diff**
  antes de aceitar (invariante 94).
- `ON CONFLICT` não infere índice único parcial/de expressão (invariante 11 da Dieta): use
  select-then-insert/update onde o índice for parcial.
- Lógica de decisão pura com `agora` injetado e testada (conciliação, deduplicação, escolha de
  conta); o I/O separado.
- `export-tables.ts`: a(s) tabela(s) de credencial **não entram no backup** — mesmo motivo de
  `google_integrations` hoje. Somar a seção, não reescrever a dos outros.
- Responsivo + dark/light; pt-BR.
- Orçamento de bundle: `/agenda` e `/configuracoes` estão perto do teto; diálogos novos entram
  por `next/dynamic` + `useLazyDialog`.

## 5. Modelo de dados

### 5.1 Contas

`google_integrations` deixa de ser "uma por usuário" e passa a ser **uma linha por conta**.
Decisão minha: **evoluir a tabela existente** (em vez de criar outra), porque os tokens, o
refresh e o fluxo OAuth já leem dela.

- Remove `unique (user_id)`.
- Acrescenta:
  - `google_sub text not null` — id estável da conta Google (campo `sub` do userinfo). É ele que
    identifica "a mesma conta" numa reconexão; o e-mail pode mudar. Único por `(user_id, google_sub)`.
  - `label text` — apelido opcional ("Trabalho"); sem apelido, a tela mostra o e-mail.
  - `color text not null` — cor da conta na agenda. Atribuída de uma paleta fixa na conexão,
    editável.
  - `is_default boolean not null default false` — **exatamente uma** conta padrão por usuário
    quando houver contas (índice único parcial `(user_id) where is_default`).
  - `last_error text` — último erro de sync **daquela conta**, sanitizado (sem token, sem corpo).
  - `needs_reconnect boolean not null default false` — refresh recusado pelo Google.
- `calendar_id` continua existindo e continua `'primary'`.
- `unique (id, user_id)` para servir de alvo às FKs compostas.
- `todo_sync_enabled` e `training_sync_enabled` **saem daqui** (ver §5.4).

Migração da linha existente: vira a conta nº 1, `is_default = true`. O `google_sub` dela não
existe ainda — o builder decide entre buscá-lo no primeiro uso do token ou exigir reconexão;
**não pode** deixar a coluna nula para sempre nem inventar valor.

### 5.2 Eventos e a deduplicação

Hoje `calendar_events` tem `google_event_id`, `google_calendar_id`, `etag` e
`unique (user_id, google_event_id)`. Com várias contas isso quebra: o **mesmo convite** pode ter
o mesmo `id` nas cópias de dois participantes — o índice único recusaria a segunda conta.

Requisito: **um compromisso = uma linha em `calendar_events`**, porque é ela que a agenda, a
busca, as notificações e a IA leem. A deduplicação acontece **na gravação (sync)**, não na tela.

Desenho recomendado (decisão minha; o builder pode propor outro que cumpra o requisito):

- Tabela-ponte **`calendar_event_google_links`**: uma linha por **cópia** do evento em cada conta
  — `event_id` → `calendar_events`, `google_account_id` → conta, `google_event_id`, `ical_uid`,
  `etag`, `synced_at`. FKs compostas com `user_id`. Únicos: `(google_account_id, google_event_id)`.
- `calendar_events` ganha **`google_account_id`** = a conta **dona** do evento (para onde vão
  edição e exclusão) e **`ical_uid`**. As colunas de sync antigas migram para a ponte; o builder
  decide se as mantém espelhadas ou as remove — sem deixar duas verdades divergindo.
- **Chave da deduplicação: `iCalUID`** do recurso do Google (é o identificador do compromisso
  entre calendários diferentes; o `id` não é garantido igual). Ao puxar de uma conta, se já
  existe evento do dono com o mesmo `ical_uid`, a cópia vira **mais um link** no evento
  existente, não uma linha nova.
- **Qual conta é a dona** de um evento mesclado (decisão minha): a conta do **organizador**,
  se for uma das contas conectadas; senão, a conta em que o evento chegou primeiro.
- Evento criado no sistema: dono = a conta escolhida pelo usuário.

Consequências que o builder precisa cobrir:
- Cancelado/excluído em **uma** conta mas presente em outra: remove só aquele link; o evento
  some do sistema só quando não restar link nenhum (e não for evento local). Se a conta dona
  perder o link, a dona passa para outra conta que ainda tem cópia.
- A janela de conciliação (−30 d, +180 d) e a regra "ausente na janela = excluído" passam a valer
  **por conta**: um evento ausente da conta A não pode ser apagado por causa disso se ainda
  estiver na conta B.
- Eventos locais (`origin = 'local'`) **sem** conta ficam só no sistema. Hoje o sync empurra
  todo evento local pendente para "a" conta; daqui em diante ele empurra para a conta escolhida
  no evento, e evento sem conta **não é empurrado**. Os eventos locais antigos já enviados
  recebem a conta nº 1 na migração; os nunca enviados ficam como estão hoje (pendentes para a
  conta padrão) — decisão minha, para não mudar o comportamento de quem já usava.

### 5.3 Pontes do TO-DO e de Treinos

`todo_calendar_sync` e `training_calendar_sync` guardam `external_event_id` sem dizer **em qual
conta**. Ganham `google_account_id` (FK composta). Sem isso, trocar a conta de destino deixaria o
sistema tentando atualizar/excluir na conta nova um evento que mora na antiga.

Regra (decisão minha): trocar a conta de destino **não move** eventos já enviados — eles
continuam sendo atualizados/removidos na conta onde estão (a do link); só o que for enviado
dali em diante vai para a nova.

### 5.4 Preferências de envio

As chaves `todo_sync_enabled` / `training_sync_enabled` viram, por módulo, **"envio desligado"
ou "envio para a conta X"**. O builder escolhe onde guardar (ex.: `todo_google_account_id` e
`training_google_account_id` numa tabela de preferências do dono, com FK composta e
`on delete set null`). Continuam **nascendo desligadas** (invariante 21 da 17-F). Desconectar a
conta escolhida **desliga** o envio daquele módulo e a tela diz isso.

## 6. Comportamento

### 6.1 Conectar
- Botão "Conectar outra conta Google". O OAuth passa a pedir `prompt=consent select_account`,
  senão o Google entra direto na conta já logada no navegador e o dono não consegue escolher.
- Conectar uma conta já conectada (mesmo `google_sub`) **atualiza** a linha (tokens, e-mail),
  não cria outra.
- A primeira conta conectada vira a padrão.
- O callback continua validando `state` (anti-CSRF) e continua sem expor token.

### 6.2 Gerenciar (onde hoje fica o card do Google)
Lista das contas: e-mail, apelido, cor, "padrão", último sync, estado ("ok" / "erro: …" /
"reconectar"). Ações: definir como padrão, renomear, trocar cor, reconectar, desconectar.

### 6.3 Desconectar
- Revoga o token (best-effort, como hoje) e apaga a linha da conta.
- Eventos que **só** existiam por causa daquela conta saem da agenda do sistema. **Nada é
  apagado no Google.**
- Evento mesclado que também está em outra conta **fica**, com a dona trocada.
- Evento **criado no sistema** e enviado àquela conta: **fica no sistema** como evento local,
  sem conta (decisão minha — foi o dono quem o criou aqui).
- Desconectar a conta padrão com outras restantes: o sistema pede para escolher a nova padrão
  (ou escolhe a mais antiga e avisa — fica com o builder, desde que **sempre** haja uma padrão).
- Antes de confirmar, a tela diz o que sai e o que fica (mesma disciplina da exclusão em massa
  da IA, invariante 88).

### 6.4 Sincronizar
- Um botão, todas as contas, em sequência ou paralelo limitado. Cada conta tem resultado
  próprio; falha em uma registra `last_error`/`needs_reconnect` nela e **as outras seguem**.
- O resumo diz por conta: puxados, enviados, removidos, ou o erro.

### 6.5 Criar e editar
- Formulário de compromisso ganha o campo **"Conta Google"**: as contas conectadas + "Só no
  sistema". Pré-selecionada: a conta padrão. Sem contas conectadas, o campo não aparece.
- Editar/excluir escreve **só** na conta dona (via o link dela). Mudar a conta de um evento já
  criado está fora de escopo: o campo fica somente leitura na edição.
- Edição de um evento em que o dono **não é o organizador**: o Google aceita alterar a própria
  cópia; o builder confere o comportamento real e, se a edição não puder chegar ao organizador,
  a tela não pode prometer que chegou.

### 6.6 Exibição
- Cada evento vindo do Google mostra a **cor da conta dona** como marcador (faixa ou ponto),
  sem substituir a cor por tipo que existe hoje (decisão minha).
- Filtro por conta na `/agenda`, no estado da URL (clique, não texto — regra do `useUrlText`
  não se aplica). Decisão minha; sai barato e ajuda quem tem muitas contas.
- No detalhe de um evento mesclado: "Está nas contas: pessoal@…, trabalho@…".

### 6.7 IA (`calendar.criar_evento`)
- O command não ganha campo de conta (decisão minha): o compromisso criado pela IA vai para a
  **conta padrão**, e a previsão **diz qual é**, com o e-mail, antes da confirmação — é a
  invariante 44 continuando verdadeira. Mudar isso (deixar a IA escolher a conta) mexe no
  schema da ferramenta e no hash do efeito; fica para outra tarefa.
- A previsão de exclusão (`excluirEvento`) passa a citar a conta **dona** do evento, não "a"
  conta.
- Atenção: `calendar-preview.ts` lê `getGoogleConnectionStatus()` — que hoje devolve um e-mail
  só. A troca para várias contas precisa manter o arquivo-preview só-leitura (invariante 40).

## 7. Pontos do código que assumem uma conta só (mapeados em 2026-10-25)

- `src/lib/google/tokens.ts` — tudo por `user_id` com `maybeSingle()`; vira "por conta".
  `getValidAccessToken(ctx)` passa a receber a conta.
- `src/lib/google/oauth.ts` — `prompt`, e buscar `sub` além do e-mail.
- `src/app/api/google/connect/route.ts`, `callback/route.ts`.
- `src/lib/actions/calendar.ts` — `syncGoogleCalendar`, `disconnectGoogle`, `setTodoGoogleSync`,
  `syncTodoToGoogle`, update de evento.
- `src/lib/calendar/services.ts` — envio/edição/exclusão no Google.
- `src/lib/calendar/sync.ts` (`reconcile`, puro) e `mapping.ts` (passar a ler `iCalUID`,
  organizador).
- `src/lib/calendar/queries.ts` — `getGoogleConnectionStatus`.
- `src/lib/todo/calendar-sync.ts`, `src/lib/training/calendar-sync.ts`,
  `src/lib/actions/training-integrations.ts`.
- `src/lib/ai/approval/commands/calendar-preview.ts` e `calendar.ts`.
- `src/components/calendar/google-connect-card.tsx` e o formulário de evento.
- `src/lib/settings/export-tables.ts` (+ teste) e `src/app/api/export/route.ts`.
- `src/types/database.ts` (`GoogleIntegrationRow`, `GoogleConnectionStatus`), `src/types/supabase.ts`.
- Busca global e notificações leem `calendar_events`: com a deduplicação na gravação, não devem
  precisar mudar — **o builder confirma**.

## 8. Testes que provam o desenho

- Deduplicação (pura): duas contas com o mesmo `iCalUID` → um evento, dois links; cancelado em
  uma → um link; cancelado nas duas → evento removido; dona passa adiante.
- "Ausente na janela" por conta não apaga evento presente em outra conta.
- Escolha da dona (organizador conectado × primeira chegada).
- Falha de token numa conta não impede o plano das outras.
- Sempre exatamente uma conta padrão (conectar, desconectar a padrão, desconectar a última).
- Desconectar: o plano do que sai e do que fica (puro), incluindo evento local enviado.
- Pontes TO-DO/Treinos atualizam na conta do link, não na conta de destino atual.
- `export-tables`: nenhuma tabela com token entra; a ponte nova de eventos entra.
- Varredura de que nenhum token chega a `last_error`.

## 9. Fica com o builder

- Paleta de cores das contas e o visual do marcador.
- Se as colunas de sync antigas de `calendar_events` são removidas ou espelhadas.
- Como obter o `google_sub` da conta já existente (§5.1).
- Sync em sequência ou com paralelismo limitado.
- Onde guardar a conta de destino de TO-DO e Treinos (§5.4).
- Texto exato das telas, seguindo o tom do projeto.

## 10. Risco registrado, fora do escopo

Os tokens OAuth do Google ficam **em claro** em `google_integrations` (protegidos por RLS e por
nunca saírem do servidor), ao contrário das chaves de IA, que usam envelope AES-256-GCM
(invariante 7). Com várias contas, a exposição em caso de vazamento do banco cresce na mesma
proporção. Cifrá-los reaproveitando o mecanismo da IA é uma tarefa própria, recomendada.
