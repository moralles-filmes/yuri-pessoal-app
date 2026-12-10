/**
 * REDESIGN-08 · A2 — o nome do treino aparece no calendário (varredura da fonte, sem comentários).
 *
 * A 1280 px a coluna da semana tem ~95 px; com a alça e o menu na MESMA linha do nome, sobravam
 * 19 px (2–3 letras). Não há teste de componente neste projeto: o contrato é lido da fonte.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SRC, semComentarios } from "@/lib/theme/ler-tokens";

// CRLF -> LF na leitura: o repo roda com autocrlf, e as âncoras abaixo não podem depender disso.
const fonte = semComentarios(
  fs
    .readFileSync(path.join(SRC, "app", "(app)", "treinos", "calendario", "calendar-client.tsx"), "utf8")
    .replace(/\r\n/g, "\n"),
);

/** Recorta da primeira âncora até a primeira ocorrência de `fim` depois dela; âncora é texto ou regex. */
const recorte = (inicio: string | RegExp, fim: string) => {
  const m = typeof inicio === "string" ? null : inicio.exec(fonte);
  const i = typeof inicio === "string" ? fonte.indexOf(inicio) : (m?.index ?? -1);
  const tamanho = typeof inicio === "string" ? inicio.length : (m?.[0].length ?? 0);
  expect(i, String(inicio)).toBeGreaterThanOrEqual(0);
  const f = fonte.indexOf(fim, i + tamanho);
  expect(f, fim).toBeGreaterThan(i);
  return fonte.slice(i, f);
};

const classesDe = (trecho: string) => new Set(trecho.match(/[^\s"'`{}<>]+/g) ?? []);

describe("A2 · nome visível em até duas linhas", () => {
  const entrada = recorte("function DraggableEntry(", "function MonthView(");
  const ramoDescanso = entrada.slice(0, entrada.indexOf("ref={setNodeRef}"));
  const ramoTreino = entrada.slice(entrada.indexOf("ref={setNodeRef}"));
  const mes = recorte("function MonthView(", "function ListView(");

  it("treino: o nome usa line-clamp-2 e break-words, sem truncate", () => {
    const p = ramoTreino.match(/<p className="([^"]*)">\{nomeNoCalendario\(entry\)\}<\/p>/)?.[1] ?? "";
    expect(p).not.toBe("");
    const c = classesDe(p);
    expect(c.has("line-clamp-2")).toBe(true);
    expect(c.has("break-words")).toBe(true);
    expect(c.has("truncate")).toBe(false);
  });

  it("descanso: o título usa line-clamp-2 e break-words, sem truncate", () => {
    const span = ramoDescanso.match(/<span className="([^"]*)">\{entry\.title \?\? "Descanso"\}<\/span>/)?.[1] ?? "";
    expect(span).not.toBe("");
    const c = classesDe(span);
    expect(c.has("line-clamp-2")).toBe(true);
    expect(c.has("break-words")).toBe(true);
    expect(c.has("truncate")).toBe(false);
  });

  it("treino: alça e menu ficam numa linha própria; o nome não divide a linha com eles", () => {
    const iAlca = ramoTreino.indexOf("{...listeners}");
    const iMenu = ramoTreino.indexOf("<DropdownMenu>");
    const iFimMenu = ramoTreino.indexOf("</DropdownMenu>");
    const iNome = ramoTreino.indexOf("{nomeNoCalendario(entry)}");
    expect(iAlca).toBeGreaterThan(0);
    expect(iNome).toBeGreaterThan(iFimMenu);
    // O contêiner que abriga alça e menu é `flex items-center justify-between`, e fecha antes do nome.
    const linha = ramoTreino.lastIndexOf('<div className="flex items-center justify-between', iAlca);
    expect(linha, "linha própria da alça e do menu").toBeGreaterThanOrEqual(0);
    expect(iMenu).toBeGreaterThan(iAlca);
    // Entre a abertura dessa linha e o nome há o fechamento dela (</DropdownMenu> + </div>).
    expect(ramoTreino.slice(iFimMenu, iNome)).toMatch(/<\/DropdownMenu>\s*<\/div>/);
    // O nome não é irmão do botão de arrastar no mesmo flex.
    expect(ramoTreino.slice(linha, iNome)).not.toContain('<div className="min-w-0 flex-1">');
  });

  it("descanso: lua e remover numa linha própria; o nome vem abaixo, em largura cheia", () => {
    const iLinha = ramoDescanso.search(/<div className="flex items-center justify-between[^"]*">/);
    expect(iLinha, "linha própria da lua e do botão remover").toBeGreaterThanOrEqual(0);
    const iLua = ramoDescanso.indexOf("<Moon");
    const iRemover = ramoDescanso.indexOf('aria-label="Remover marcação de descanso"');
    const iNome = ramoDescanso.indexOf('{entry.title ?? "Descanso"}');
    expect(iLua).toBeGreaterThan(iLinha);
    expect(iRemover).toBeGreaterThan(iLua);
    // O nome vem DEPOIS do fechamento da linha da lua + remover: não é irmão do botão no mesmo flex.
    expect(iNome).toBeGreaterThan(iRemover);
    expect(ramoDescanso.slice(iRemover, iNome)).toMatch(/<\/button>\s*<\/div>/);
    // A lua é decorativa, e a borda tracejada e as cores do descanso continuam.
    expect(ramoDescanso).toMatch(/<Moon[^>]*aria-hidden/);
    expect(classesDe(ramoDescanso).has("border-dashed")).toBe(true);
    expect(classesDe(ramoDescanso).has("text-muted-on-fog")).toBe(true);
    // O contêiner do nome tem min-w-0.
    expect(ramoDescanso.slice(iRemover, iNome)).toMatch(/<(div|p)[^>]*className="[^"]*min-w-0/);
  });

  it("treino: o selo de status quebra em vez de estourar a entrada", () => {
    const badge = ramoTreino.match(/<Badge[^>]*className="([^"]*)"/)?.[1] ?? "";
    expect(badge).not.toBe("");
    const c = classesDe(badge);
    for (const k of ["h-auto", "max-w-full", "whitespace-normal"]) expect(c.has(k), k).toBe(true);
  });

  it("treino: o botão de arrastar e o menu mantêm nome acessível e atributos do useDraggable", () => {
    expect(ramoTreino).toContain("{...attributes}");
    expect(ramoTreino).toContain("{...listeners}");
    expect(ramoTreino).toMatch(/aria-label=\{`Arrastar \$\{entry\.workoutName \?\? "treino"\} para outro dia`\}/);
    expect(ramoTreino).toMatch(/aria-label=\{`Ações de \$\{entry\.workoutName \?\? "treino"\}`\}/);
  });

  it("chip do mês: nome em line-clamp-2 break-words, alinhado por items-start, sem truncate", () => {
    const chip = recorte(/<span\s+key=\{entry\.id\}/, "{dayEntries.length > 3");
    const raiz = chip.match(/className=\{cn\(\s*"([^"]*)"/)?.[1] ?? "";
    const c = classesDe(raiz);
    expect(c.has("items-start")).toBe(true);
    expect(c.has("items-center")).toBe(false);
    expect(c.has("truncate")).toBe(false);
    const nome = chip.match(/<span className="([^"]*)">\s*\{entry\.entryKind === "descanso"/)?.[1] ?? "";
    expect(nome).not.toBe("");
    const n = classesDe(nome);
    expect(n.has("line-clamp-2")).toBe(true);
    expect(n.has("break-words")).toBe(true);
    expect(n.has("truncate")).toBe(false);
    expect(mes).toContain("title={ROTULOS_DO_STATUS[status]}");
  });

  it("a coluna da semana diz o nome completo: aria-label por rotuloDaColunaDaSemana com as entradas do dia", () => {
    const coluna = recorte("function DayColumn(", "function DraggableEntry(");
    expect(coluna).toMatch(/aria-label=\{rotuloDaColunaDaSemana\(\s*date,\s*hoje,\s*entradas\s*\)\}/);
    const semana = recorte("function WeekView(", "function DayColumn(");
    expect(semana).toContain("entradas={day.entries.map(");
    expect(semana).toContain("nomeNoCalendario(entry)");
    expect(semana).toContain("textoDaTroca(entry)");
  });
});
