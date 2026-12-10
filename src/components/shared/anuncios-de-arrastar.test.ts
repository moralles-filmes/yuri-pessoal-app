/**
 * O dnd-kit anuncia o arraste em inglês e lê o `id` do item (um uuid) ao leitor de tela. Todo
 * `DndContext` do app passa `accessibility={ACESSIBILIDADE_DO_ARRASTAR}`: frases curtas em pt-BR,
 * sem id. Sem teste de componente, a prova é a varredura da fonte + o teste puro das funções.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SRC, semComentarios } from "@/lib/theme/ler-tokens";
import {
  ACESSIBILIDADE_DO_ARRASTAR,
  INSTRUCAO_DE_ARRASTAR,
} from "./anuncios-de-arrastar";

const ID_ATIVO = "11111111-aaaa-4bbb-8ccc-active000001";
const ID_ALVO = "22222222-bbbb-4ccc-8ddd-over00000002";
const ativo = { id: ID_ATIVO } as never;
const alvo = { id: ID_ALVO } as never;

const anuncios = ACESSIBILIDADE_DO_ARRASTAR.announcements!;

describe("anúncios do arraste · funções puras", () => {
  it("devolvem pt-BR e nunca contêm o id do item nem o do destino", () => {
    const frases = [
      anuncios.onDragStart({ active: ativo }),
      anuncios.onDragOver({ active: ativo, over: alvo }),
      anuncios.onDragOver({ active: ativo, over: null }),
      anuncios.onDragEnd({ active: ativo, over: alvo }),
      anuncios.onDragEnd({ active: ativo, over: null }),
      anuncios.onDragCancel({ active: ativo, over: alvo }),
      anuncios.onDragCancel({ active: ativo, over: null }),
      INSTRUCAO_DE_ARRASTAR,
      ACESSIBILIDADE_DO_ARRASTAR.screenReaderInstructions?.draggable,
    ];
    for (const frase of frases) {
      expect(typeof frase).toBe("string");
      expect(frase).not.toContain(ID_ATIVO);
      expect(frase).not.toContain(ID_ALVO);
      expect(frase).not.toMatch(/\b(?:Picked up|Draggable|dropped|moved|cancelled)\b/i);
    }
  });

  it("dizem o que aconteceu, com e sem destino", () => {
    expect(anuncios.onDragStart({ active: ativo })).toBe("Item selecionado para mover.");
    expect(anuncios.onDragOver({ active: ativo, over: alvo })).toBe("Sobre um destino.");
    expect(anuncios.onDragOver({ active: ativo, over: null })).toBe("Fora de um destino.");
    expect(anuncios.onDragEnd({ active: ativo, over: alvo })).toBe("Item solto.");
    expect(anuncios.onDragEnd({ active: ativo, over: null })).toBe("Item solto fora de um destino.");
    expect(anuncios.onDragCancel({ active: ativo, over: null })).toBe("Movimento cancelado.");
  });

  it("a instrução cita Espaço/Enter, as setas e Esc", () => {
    expect(INSTRUCAO_DE_ARRASTAR).toBe(
      "Para mover, pressione Espaço ou Enter. Use as setas para escolher o destino, Espaço ou Enter para soltar e Esc para cancelar.",
    );
  });
});

describe("anúncios do arraste · o módulo é puro", () => {
  const fonte = semComentarios(
    fs.readFileSync(path.join(SRC, "components", "shared", "anuncios-de-arrastar.ts"), "utf8"),
  );

  it("sem `use client` e só `import type` (nenhum runtime na casca)", () => {
    expect(fonte).not.toMatch(/["']use client["']/);
    const imports = [...fonte.matchAll(/^import\s[^;]*;/gm)].map((m) => m[0]);
    expect(imports.length).toBeGreaterThan(0);
    for (const i of imports) expect(i, i).toMatch(/^import type\b/);
  });

  it("não interpola `active.id` nem `over.id`", () => {
    expect(fonte).not.toMatch(/\.id\b/);
    expect(fonte).not.toContain("${");
  });
});

describe("anúncios do arraste · todo `DndContext` os usa", () => {
  function arquivos(pasta: string): string[] {
    return fs.readdirSync(pasta, { withFileTypes: true }).flatMap((e) => {
      const caminho = path.join(pasta, e.name);
      if (e.isDirectory()) return arquivos(caminho);
      return e.name.endsWith(".tsx") && !e.name.endsWith(".test.tsx") ? [caminho] : [];
    });
  }

  const comContexto = arquivos(SRC)
    .map((abs) => ({ abs, codigo: semComentarios(fs.readFileSync(abs, "utf8")) }))
    .filter(({ codigo }) => /<DndContext[\s>]/.test(codigo));

  it("a varredura achou os contextos do app (anti-tautologia)", () => {
    expect(comContexto.length).toBeGreaterThanOrEqual(4);
  });

  it("cada um passa `accessibility={ACESSIBILIDADE_DO_ARRASTAR}` e importa o módulo", () => {
    const sem = comContexto
      .filter(
        ({ codigo }) =>
          !/<DndContext[^>]*\baccessibility=\{ACESSIBILIDADE_DO_ARRASTAR\}/.test(codigo) ||
          !/import\s*\{[^}]*\bACESSIBILIDADE_DO_ARRASTAR\b[^}]*\}\s*from\s*"@\/components\/shared\/anuncios-de-arrastar"/.test(
            codigo,
          ),
      )
      .map(({ abs }) => path.relative(SRC, abs).split(path.sep).join("/"));
    expect(sem).toEqual([]);
  });
});
