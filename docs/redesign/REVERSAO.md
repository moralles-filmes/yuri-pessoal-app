# REVERSAO — como desfazer o PR único do redesign (#65)

**Escrito na REDESIGN-08 (2026-11-07).** Vale para o merge de `feat/redesign-00-auditoria` em
`main` pelo PR #65 (D67). As levas anteriores (PRs #56 a #64, fases 00 a 03-G) já estão em `main`
e **não** são desfeitas por este documento.

## 1. Antes do merge — anote dois números

1. O **deploy de produção atual** na Vercel (o id `dpl_…` e o commit de `main`). É o alvo do
   rollback do §3.
2. O **md5 dos saldos** (é o mesmo SQL de toda fase do redesign):

   ```sql
   select md5(string_agg(id::text || ':' || public.account_balance(id)::text, ',' order by id))
     from public.accounts;
   ```

   Na 08 ele deu `15d93bd1c1d3e55a40db6210dff0eb3b` no início e no fim. Um número diferente antes
   do merge só significa que você lançou algo desde então — anote o novo.

## 2. Reverter o código

Por PR, nunca push direto em `main`:

```bash
git switch main && git pull
git switch -c revert/redesign-65
git revert -m 1 <commit do merge do #65>   # -m 1: mantém o lado de main
git push -u origin revert/redesign-65       # e abra o PR de reversão
```

O CI roda os cinco comandos. O merge desse PR gera um deploy novo, igual ao `main` anterior.

## 3. Reverter a produção sem esperar o CI (Vercel)

Se a produção quebrou e não dá para esperar o PR de reversão: **Instant Rollback** para o deploy
anotado no §1 (painel da Vercel → Deployments → o deploy → *Instant Rollback*). Ele troca só o
código servido; o banco não muda. Depois, faça o §2 mesmo assim — sem ele, o próximo push em
`main` publica o redesign de novo.

## 4. O que NÃO reverte: o banco

Nenhuma migration é desfeita por `git revert` nem pelo rollback. O PR #65 leva **quatro**, todas
já aplicadas no projeto `yjvnlbjvippefvzgrxxw`. Nomeadas **pelo arquivo** — a 04-C reusou os
nomes "M1/M2/M3", que já eram de migrations da 03.

| Arquivo | Fase | O que cria | Efeito com o código antigo |
| --- | --- | --- | --- |
| `20261025120000_salvar_lancamento_atomico.sql` | 03-G2 | `salvar_lancamento`, `criar_compra_parcelada` | Nenhum: o código de `main` não chama nenhuma das duas |
| `20261102120000_reembolso_vinculo.sql` | 04-C | `transactions.reembolso_pessoa_id`, FKs compostas, colunas da revisão de importação | Colunas nulas ficam paradas; o código antigo não as lê nem escreve |
| `20261102120100_reembolso_realocacao.sql` | 04-C | `realocar_reembolsos_da_pessoa` + **6 triggers** em `transactions` e `receivables` | ⚠️ **Continuam ativos** (ver abaixo) |
| `20261102120200_reembolso_salvar_lancamento.sql` | 04-C | nova versão de `salvar_lancamento` | Nenhum: o código antigo não a chama |

As anteriores (M1 `receivable_receipts`, M2 e M2b `liquidado_em` / `account_balance_before`, M3
`categories.classificacao_padrao`, M-F `pagar_fatura`) já estão em `main` e continuam valendo.

### ⚠️ Os triggers de realocação da 04-C

Eles disparam em todo insert, update e delete de `transactions` e `receivables`, mas **só agem**
quando há receita com `reembolso_pessoa_id` preenchido. Com o código antigo nada novo ganha essa
coluna. O que já tiver sido vinculado depois do deploy continua realocando sozinho, e a tela antiga
de `/terceiros` (com o "Receber" manual) passa a conviver com essas alocações automáticas.

**Para saber se isso importa**, depois de reverter:

```sql
select count(*) from public.transactions where reembolso_pessoa_id is not null;
select count(*) from public.receivable_receipts where transaction_id is not null;
```

Zero nas duas: nada a fazer. Diferente de zero: a decisão de desligar os triggers é **sua** — o
SQL de reversão está no cabeçalho do próprio arquivo (`drop trigger …`, `drop function …`) e o
`delete from public.receivable_receipts where transaction_id is not null` só se você reverter a
fase inteira. Rode o md5 do §1 antes e depois.

### Conferir a função `salvar_lancamento`

```sql
select pg_get_function_identity_arguments(p.oid)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('salvar_lancamento', 'criar_compra_parcelada');
```

Com o código revertido, `grep -rn "salvar_lancamento\|criar_compra_parcelada" src` não acha
nada — as funções ficam no banco sem chamador. Removê-las é opcional e também é decisão sua.

## 5. Depois de reverter — confira

1. `curl -sD - -o /dev/null https://app.yurimoraes.com.br/login | grep x-vercel-id` →
   `gru1::gru1` (a região do banco; ver `CLAUDE.md`).
2. md5 dos saldos (§1) igual ao anotado.
3. `/dashboard`, `/dashboard/financeiro`, `/faturas`, `/terceiros` e `/relatorios` abrem sem erro.
4. As duas contagens do §4.

## 6. Reverter o vidro (#68, #69) e a etapa final da 08

**Escrito em 2026-12-10.** Vale para três merges já em `main` (ou a entrar): o vidro 09-A a 09-F
(PR #68, `8389279`), a barra de ações do celular 09-G (PR #69, `a1bda0d`) e a etapa final da 08
(achados A1 a A8 e defeitos da regressão). **Nenhuma das três tem migration.** Elas vêm
depois do PR #65 do §2, que o §2 desfaz e este não.

### Ordem: esta etapa → #69 → #68

Cada uma por PR, com `git revert -m 1 <commit do merge>`, **na ordem inversa** da entrada:

1. **A etapa final da 08**, primeiro. Ela edita a mesma linha `export const viewport` que a #69
   criou, e a #69 se apoia na casca da #68.
2. **A #69** (`a1bda0d`).
3. **A #68** (`8389279`).

```bash
git switch main && git pull
git switch -c revert/redesign-08-final
git revert -m 1 <commit do merge da etapa final>
git push -u origin revert/redesign-08-final       # e abra o PR de reversão
# repita para a #69 e depois para a #68, cada uma em seu PR
```

Reverter fora de ordem conflita: a #69 criou a linha `export const viewport` e a etapa final a editou,
então reverter a #69 antes dela dá conflito nessa linha. O Instant Rollback do §3 vale aqui também e é
mais rápido; o PR de reversão é o que impede o próximo push em `main` de publicar tudo de novo.

### O que não se reverte sozinho

- **`viewport-fit=cover`:** criado pela #69 na linha `export const viewport`. Reverter só a #69 com a
  etapa final ainda em `main` conflita nessa linha, e a resolução manual **tem de manter o
  `themeColor`** (par claro `#e8ecf3` e escuro `#0a0c11`) que a etapa final acrescentou.
- **As preferências do assistente no banco** (`floating_corner` e `floating_hidden`): já existiam antes
  da 09 e continuam valendo, qualquer que seja o código.
- **Os cookies `yuri:sidebar-*`:** ficam no navegador de quem os gravou; nenhuma reversão os apaga.
- **O banco:** nada a desfazer. As três não têm migration.

### Depois de reverter — confira

1. `curl -sD - -o /dev/null https://app.yurimoraes.com.br/login | grep x-vercel-id` → `gru1::gru1`.
2. `/dashboard`, `/dashboard/financeiro`, `/faturas`, `/treinos/calendario` e `/ia` abrem sem erro e
   sem rolagem horizontal a 390 px.
3. Se a etapa final foi revertida, o defeito A4 volta: a sidebar recolhida pode reabrir expandida ao
   recarregar. Isso é o comportamento anterior, não uma falha da reversão.
