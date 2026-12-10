/**
 * REDESIGN-08 · Tarefa 5 (A5) — `themeColor` com a cor da névoa.
 *
 * O tema é escolhido no app (`defaultTheme="dark"`, `enableSystem={false}`). A meta
 * `theme-color` pinta a barra do navegador no celular: o par por `prefers-color-scheme` vale até
 * a hidratação e, depois dela, o `ThemeProvider` escreve a cor do tema RESOLVIDO nas duas metas.
 *
 * A cor é `--fog-base` de cada tema — a que preenche o topo e as bordas da névoa (as manchas
 * variam com a largura, e a meta só aceita uma cor). Os valores esperados saem de `globals.css`
 * por `ler-tokens.ts`; nenhum literal de cor mora só neste teste.
 *
 * Prova por varredura do código-fonte (o projeto não tem teste de componente), ignorando
 * comentários e tolerando CRLF. Invariante 91: o provider não ganha import novo.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SRC, claro, escuro, semComentarios } from "./ler-tokens";

function ler(rel: string): string {
  const abs = path.join(SRC, rel);
  // arquivo ausente vira texto vazio: a asserção falha com a causa, em vez de derrubar a suíte
  if (!fs.existsSync(abs)) return "";
  return semComentarios(fs.readFileSync(abs, "utf8")).replace(/\r\n/g, "\n");
}

const LAYOUT = ler("app/layout.tsx");
const PROVIDER = ler("components/providers/theme-provider.tsx");

/** Corpo `{ … }` do `export const viewport`, contando profundidade de chaves. */
function corpoDoViewport(): string {
  const inicio = LAYOUT.indexOf("export const viewport");
  if (inicio < 0) return "";
  const abre = LAYOUT.indexOf("{", LAYOUT.indexOf("=", inicio));
  if (abre < 0) return "";
  let profundidade = 0;
  for (let i = abre; i < LAYOUT.length; i += 1) {
    if (LAYOUT[i] === "{") profundidade += 1;
    else if (LAYOUT[i] === "}") {
      profundidade -= 1;
      if (profundidade === 0) return LAYOUT.slice(abre + 1, i);
    }
  }
  return "";
}

/** Itens `{ media: "…", color: "…" }` de `themeColor`, na ordem em que aparecem. */
function itensDoThemeColor(): Array<{ media: string; color: string }> {
  const corpo = corpoDoViewport();
  const m = corpo.match(/themeColor\s*:\s*\[([\s\S]*?)\]/);
  if (!m) return [];
  const itens: Array<{ media: string; color: string }> = [];
  for (const item of m[1].matchAll(/\{([^{}]*)\}/g)) {
    const media = item[1].match(/media\s*:\s*["']([^"']+)["']/)?.[1];
    const color = item[1].match(/color\s*:\s*["']([^"']+)["']/)?.[1];
    if (media && color) itens.push({ media, color });
  }
  return itens;
}

describe("viewport.themeColor (layout da raiz)", () => {
  it("mantém viewportFit: cover", () => {
    expect(corpoDoViewport()).toMatch(/viewportFit\s*:\s*["']cover["']/);
  });

  it("tem exatamente dois itens: claro e escuro, por prefers-color-scheme", () => {
    const itens = itensDoThemeColor();
    expect(itens.map((i) => i.media).sort()).toEqual([
      "(prefers-color-scheme: dark)",
      "(prefers-color-scheme: light)",
    ]);
  });

  it("a cor de cada item é o --fog-base do tema correspondente, lido de globals.css", () => {
    const itens = itensDoThemeColor();
    const doClaro = itens.find((i) => i.media === "(prefers-color-scheme: light)");
    const doEscuro = itens.find((i) => i.media === "(prefers-color-scheme: dark)");
    const fogClaro = claro.get("fog-base");
    const fogEscuro = escuro.get("fog-base");

    expect(fogClaro).toBeTruthy();
    expect(fogEscuro).toBeTruthy();
    expect(doClaro?.color.toLowerCase()).toBe(fogClaro?.toLowerCase());
    expect(doEscuro?.color.toLowerCase()).toBe(fogEscuro?.toLowerCase());
  });
});

describe("ThemeProvider sincroniza a meta theme-color com o tema resolvido", () => {
  it("continua importando só react e next-themes (invariante 91)", () => {
    const origens = [...PROVIDER.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
    expect(origens.sort()).toEqual(["next-themes", "react"]);
    expect(PROVIDER).not.toMatch(/\bimport\s*\(/);
    expect(PROVIDER).not.toMatch(/\brequire\s*\(/);
  });

  it("observa a classe de document.documentElement com MutationObserver", () => {
    expect(PROVIDER).toMatch(/new\s+MutationObserver\s*\(/);
    expect(PROVIDER).toMatch(/\.observe\(\s*document\.documentElement\s*,/);
    expect(PROVIDER).toMatch(/attributeFilter\s*:\s*\[\s*["']class["']\s*\]/);
  });

  it("lê --fog-base por getComputedStyle(document.documentElement)", () => {
    expect(PROVIDER).toMatch(
      /getComputedStyle\(\s*document\.documentElement\s*\)[\s\S]*?getPropertyValue\(\s*["']--fog-base["']\s*\)/,
    );
  });

  it("escreve content em TODAS as meta theme-color e ignora valor vazio", () => {
    expect(PROVIDER).toMatch(/querySelectorAll\(\s*['"]meta\[name="theme-color"\]['"]\s*\)/);
    expect(PROVIDER).toMatch(/\.setAttribute\(\s*["']content["']\s*,|\.content\s*=/);
    // valor vazio não escreve nada
    expect(PROVIDER).toMatch(/if\s*\(\s*!\s*\w+\s*\)\s*return/);
  });

  it("renderiza <SincronizaCorDoTema /> DENTRO do NextThemesProvider", () => {
    expect(PROVIDER).toMatch(
      /<NextThemesProvider\b[^>]*>[\s\S]*?<SincronizaCorDoTema\s*\/>[\s\S]*?<\/NextThemesProvider>/,
    );
  });

  it("o mesmo observer também vigia document.head (o Next reescreve as metas ao navegar)", () => {
    // um único MutationObserver, dois alvos
    expect(PROVIDER.match(/new\s+MutationObserver\s*\(/g)).toHaveLength(1);
    const m = PROVIDER.match(/\.observe\(\s*document\.head\s*,\s*\{([^}]*)\}/);
    expect(m).not.toBeNull();
    const opcoes = m?.[1] ?? "";
    expect(opcoes).toMatch(/childList\s*:\s*true/);
    expect(opcoes).toMatch(/subtree\s*:\s*true/);
    expect(opcoes).toMatch(/attributes\s*:\s*true/);
    expect(opcoes).toMatch(/attributeFilter\s*:\s*\[[^\]]*["']content["'][^\]]*\]/);
  });

  it("só escreve na meta quando o content atual difere da cor (sem laço de realimentação)", () => {
    expect(PROVIDER).toMatch(
      /getAttribute\(\s*["']content["']\s*\)\s*!==\s*\w+[\s\S]*?setAttribute\(\s*["']content["']/,
    );
  });

  it("sincroniza uma vez ao montar e desconecta na limpeza", () => {
    expect(PROVIDER).toMatch(/useEffect\s*\(/);
    expect(PROVIDER).toMatch(/\.observe\([\s\S]*?\)/);
    // a sincronização inicial vem antes do observe
    const iSync = PROVIDER.search(/\bsincronizar\w*\s*\(\s*\)\s*;/);
    const iObserve = PROVIDER.indexOf(".observe(");
    expect(iSync).toBeGreaterThanOrEqual(0);
    expect(iSync).toBeLessThan(iObserve);
    expect(PROVIDER).toMatch(/return\s*\(\s*\)\s*=>\s*\{?[\s\S]*?\.disconnect\(\s*\)/);
  });
});
