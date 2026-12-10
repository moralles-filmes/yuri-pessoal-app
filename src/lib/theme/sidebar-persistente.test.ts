/**
 * REDESIGN-08 · Tarefa 4 (A4) — a sidebar recolhida sobrevive ao recarregamento.
 *
 * Causa raiz: `(app)/layout.tsx` (Server Component) importava `SIDEBAR_COOKIE` e
 * `SIDEBAR_HIDDEN_COOKIE` de `app-shell.tsx`, que começa com `"use client"`. No servidor, todo
 * export de um módulo `"use client"` vira REFERÊNCIA de cliente (uma função que lança se chamada),
 * então `cookieStore.get(SIDEBAR_COOKIE)` recebia uma função, devolvia `undefined` e a sidebar
 * voltava expandida a cada recarga — com o cookie corretamente gravado no navegador.
 *
 * A prova é por varredura do código-fonte (o projeto não tem teste de componente): o contrato
 * é que o nome do cookie mora em módulo SEM diretiva de cliente e SEM imports, e que nenhum
 * arquivo de servidor de `src/app/` importe constante SCREAMING_CASE de módulo `"use client"`.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SRC, semComentarios } from "./ler-tokens";

function ler(rel: string): string {
  const abs = path.join(SRC, rel);
  // arquivo ausente vira texto vazio: a asserção falha com a causa, em vez de derrubar a suíte
  if (!fs.existsSync(abs)) return "";
  return semComentarios(fs.readFileSync(abs, "utf8")).replace(/\r\n/g, "\n");
}

const LAYOUT = ler("app/(app)/layout.tsx");
const COOKIES = ler("components/layout/sidebar-cookies.ts");
const SHELL = ler("components/layout/app-shell.tsx");

/** Importações nomeadas: `import { A, B as C, type D } from "x"` → nomes ORIGINAIS + origem. */
function importsNomeados(codigo: string): { nomes: string[]; origem: string }[] {
  const achados: { nomes: string[]; origem: string }[] = [];
  const re = /import\s+(?:type\s+)?(?:[\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g;
  for (const m of codigo.matchAll(re)) {
    const nomes = m[1]
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith("type "))
      .map((s) => s.split(/\s+as\s+/)[0].trim());
    achados.push({ nomes, origem: m[2] });
  }
  return achados;
}

function ehCliente(codigo: string): boolean {
  return /^\s*["']use client["']/.test(codigo);
}

function arquivos(dir: string): string[] {
  const saida: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) saida.push(...arquivos(abs));
    else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) saida.push(abs);
  }
  return saida;
}

/** Resolve `@/x` (para `src/x`) e `./x` / `../x` (contra o arquivo de origem) em arquivo real. */
function resolver(origem: string, doArquivo: string): string | null {
  let base: string;
  if (origem.startsWith("@/")) base = path.join(SRC, origem.slice(2));
  else if (origem.startsWith(".")) base = path.resolve(path.dirname(doArquivo), origem);
  else return null;
  for (const cand of [`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")]) {
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand;
  }
  return null;
}

const SCREAMING = /^[A-Z][A-Z0-9_]+$/;

/** Arquivos de servidor de `src/app/` que importam constante de módulo `"use client"`. */
function constantesDeClienteNoServidor(): { arquivo: string; nome: string; origem: string }[] {
  const ocorrencias: { arquivo: string; nome: string; origem: string }[] = [];
  for (const arquivo of servidor().lista) {
    const codigo = semComentarios(fs.readFileSync(arquivo, "utf8"));
    for (const { nomes, origem } of importsNomeados(codigo)) {
      const constantes = nomes.filter((n) => SCREAMING.test(n));
      if (constantes.length === 0) continue;
      const alvo = resolver(origem, arquivo);
      if (!alvo || !ehCliente(semComentarios(fs.readFileSync(alvo, "utf8")))) continue;
      for (const nome of constantes) {
        ocorrencias.push({ arquivo: path.relative(SRC, arquivo).replace(/\\/g, "/"), nome, origem });
      }
    }
  }
  return ocorrencias;
}

function servidor(): { lista: string[] } {
  const todos = arquivos(path.join(SRC, "app"));
  return {
    lista: todos.filter((a) => !ehCliente(semComentarios(fs.readFileSync(a, "utf8")))),
  };
}

describe("sidebar recolhida persiste ao recarregar (A4)", () => {
  it("o layout do servidor importa os dois nomes do módulo sem diretiva de cliente", () => {
    const doModulo = importsNomeados(LAYOUT).find(
      (i) => i.origem === "@/components/layout/sidebar-cookies",
    );
    expect(doModulo?.nomes).toEqual(expect.arrayContaining(["SIDEBAR_COOKIE", "SIDEBAR_HIDDEN_COOKIE"]));
    // e nenhum dos dois vem mais da casca de cliente
    const daCasca = importsNomeados(LAYOUT).find((i) => i.origem === "@/components/layout/app-shell");
    expect(daCasca?.nomes ?? []).not.toContain("SIDEBAR_COOKIE");
    expect(daCasca?.nomes ?? []).not.toContain("SIDEBAR_HIDDEN_COOKIE");
  });

  it("sidebar-cookies.ts não é módulo de cliente e não importa nada", () => {
    expect(ehCliente(COOKIES)).toBe(false);
    expect(COOKIES).not.toMatch(/\bimport\b/);
    expect(COOKIES).toMatch(/export const SIDEBAR_COOKIE = "yuri:sidebar-collapsed"/);
    expect(COOKIES).toMatch(/export const SIDEBAR_HIDDEN_COOKIE = "yuri:sidebar-hidden"/);
  });

  it("a casca de cliente usa as constantes do módulo novo e não as reexporta", () => {
    const doModulo = importsNomeados(SHELL).find(
      (i) => i.origem === "./sidebar-cookies" || i.origem === "@/components/layout/sidebar-cookies",
    );
    expect(doModulo?.nomes).toEqual(expect.arrayContaining(["SIDEBAR_COOKIE", "SIDEBAR_HIDDEN_COOKIE"]));
    expect(SHELL).not.toMatch(/export\s+const\s+SIDEBAR_/);
  });

  it("os dois document.cookie gravam path=/ e max-age (vale em toda rota, por um ano)", () => {
    const gravacoes = [...SHELL.matchAll(/document\.cookie\s*=\s*`([^`]*)`/g)].map((m) => m[1]);
    expect(gravacoes).toHaveLength(2);
    expect(gravacoes.some((g) => g.includes("${SIDEBAR_COOKIE}"))).toBe(true);
    expect(gravacoes.some((g) => g.includes("${SIDEBAR_HIDDEN_COOKIE}"))).toBe(true);
    for (const g of gravacoes) {
      expect(g).toMatch(/path=\//);
      expect(g).toMatch(/max-age=\d+/);
    }
  });
});

describe("guarda geral: servidor não importa constante de módulo de cliente", () => {
  it("varre mais de 50 arquivos de servidor em src/app (anti-tautologia)", () => {
    expect(servidor().lista.length).toBeGreaterThan(50);
  });

  it("nenhum arquivo de servidor importa SCREAMING_CASE de módulo com `use client`", () => {
    expect(constantesDeClienteNoServidor()).toEqual([]);
  });
});
