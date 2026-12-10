/**
 * Regressão da 08 (R4) — fechar diálogo ou gaveta devolve o foco a quem o abriu.
 *
 * O `DialogContent` modal do Radix só devolve o foco ao `triggerRef`, que existe apenas quando o
 * diálogo abre por um `<DialogTrigger>`. Aqui quase tudo é controlado (`open` + `onOpenChange`,
 * atalho, evento da barra de ações): sem gatilho, o `preventDefault` do Radix deixava o foco no
 * `<body>`. O hook guarda o elemento focado ao abrir e o devolve ao fechar, nas duas primitivas.
 *
 * Sem infraestrutura de teste de componente, a prova é a varredura da FONTE sem comentários, mais
 * a decisão (pura) testada com objetos simples no lugar de elementos do DOM.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { deveDevolverFoco, deveGuardarOrigem } from "@/components/ui/use-retorno-do-foco";
import { SRC, semComentarios } from "./ler-tokens";

const ler = (...partes: string[]) =>
  semComentarios(fs.readFileSync(path.join(SRC, ...partes), "utf8").replace(/\r/g, ""));

describe("R4 · deveDevolverFoco (decisão pura)", () => {
  const corpo = { isConnected: true };
  const origem = { isConnected: true };
  const outro = { isConnected: true };
  const base = { prevenido: false, alvoConectado: false, guardado: origem, ativo: corpo as object | null, corpo, dentroDoConteudo: false };

  it("evento já prevenido pelo chamador: não interfere", () => {
    expect(deveDevolverFoco({ ...base, prevenido: true })).toBe(false);
  });

  it("alvo ainda conectado (fechamento simulado do StrictMode): não interfere", () => {
    expect(deveDevolverFoco({ ...base, alvoConectado: true })).toBe(false);
    expect(deveDevolverFoco({ ...base, alvoConectado: true, ativo: null })).toBe(false);
    expect(deveDevolverFoco({ ...base, alvoConectado: true, ativo: outro, dentroDoConteudo: true })).toBe(false);
  });

  it("alvo desconectado (fechamento real) com o foco perdido: devolve", () => {
    expect(deveDevolverFoco({ ...base, alvoConectado: false })).toBe(true);
  });

  it("nada guardado ao abrir: não interfere", () => {
    expect(deveDevolverFoco({ ...base, guardado: null })).toBe(false);
  });

  it("elemento guardado fora do documento: não interfere", () => {
    expect(deveDevolverFoco({ ...base, guardado: { isConnected: false } })).toBe(false);
  });

  it("elemento guardado é o <body>: não interfere (não há para onde devolver)", () => {
    expect(deveDevolverFoco({ ...base, guardado: corpo })).toBe(false);
  });

  it("foco no <body>: devolve", () => {
    expect(deveDevolverFoco({ ...base, ativo: corpo })).toBe(true);
  });

  it("sem elemento ativo: devolve", () => {
    expect(deveDevolverFoco({ ...base, ativo: null })).toBe(true);
  });

  it("foco ainda dentro do conteúdo que fecha: devolve", () => {
    expect(deveDevolverFoco({ ...base, ativo: outro, dentroDoConteudo: true })).toBe(true);
  });

  it("dono pôs o foco em outro controle fora do conteúdo: não interfere", () => {
    expect(deveDevolverFoco({ ...base, ativo: outro, dentroDoConteudo: false })).toBe(false);
  });
});

describe("R4 · deveGuardarOrigem (decisão pura)", () => {
  const origem = {};

  it("sem origem guardada: guarda, esteja o foco onde estiver", () => {
    expect(deveGuardarOrigem({ guardado: null, ativoDentroDeDialogo: false })).toBe(true);
    expect(deveGuardarOrigem({ guardado: null, ativoDentroDeDialogo: true })).toBe(true);
  });

  it("origem já guardada e foco dentro de diálogo (autoFocus / 2ª passada do StrictMode): não sobrescreve", () => {
    expect(deveGuardarOrigem({ guardado: origem, ativoDentroDeDialogo: true })).toBe(false);
  });

  it("origem velha e foco num controle fora de diálogo: renova", () => {
    expect(deveGuardarOrigem({ guardado: origem, ativoDentroDeDialogo: false })).toBe(true);
  });
});

describe("R4 · o hook", () => {
  const hook = ler("components", "ui", "use-retorno-do-foco.ts");

  it("só importa `react`", () => {
    const origens = [...hook.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]);
    expect(origens).toEqual(["react"]);
  });

  it("guarda o `document.activeElement` ao abrir", () => {
    expect(hook).toMatch(/aoAbrir[\s\S]*?document\.activeElement/);
    expect(hook).toMatch(/useRef</);
  });

  it("ao fechar: honra `defaultPrevented`, confere `isConnected` e só então previne e foca", () => {
    expect(hook).toContain("defaultPrevented");
    expect(hook).toContain("isConnected");
    const decisao = hook.match(/export function deveDevolverFoco[\s\S]*?\n\}/)?.[0] ?? "";
    expect(decisao, "função deveDevolverFoco").not.toBe("");
    expect(decisao).not.toMatch(/preventDefault|\.focus\(/);
    const aoFechar = hook.match(/const aoFechar[\s\S]*?\n\s*\}, \[\]\)/)?.[0] ?? "";
    expect(aoFechar, "callback aoFechar").not.toBe("");
    // O `preventDefault` e o `focus` só aparecem depois da decisão devolver verdadeiro.
    const idDecisao = aoFechar.indexOf("deveDevolverFoco(");
    expect(idDecisao).toBeGreaterThan(-1);
    expect(aoFechar.indexOf("preventDefault()")).toBeGreaterThan(idDecisao);
    expect(aoFechar.indexOf("focus(")).toBeGreaterThan(idDecisao);
    expect(aoFechar).toMatch(/preventScroll:\s*true/);
  });

  it("ao fechar: alvo conectado retorna ANTES de ler ou zerar a origem", () => {
    const aoFechar = hook.match(/const aoFechar[\s\S]*?\n\s*\}, \[\]\)/)?.[0] ?? "";
    expect(aoFechar).toMatch(/isConnected/);
    expect(aoFechar).toMatch(/if \(alvoConectado\) return/);
    expect(aoFechar.indexOf("if (alvoConectado) return")).toBeLessThan(aoFechar.indexOf("origemRef.current = null"));
    expect(aoFechar).toMatch(/alvoConectado,/);
  });

  it("o sentinela retorna null e captura a origem numa useLayoutEffect", () => {
    const sentinela = hook.match(/export function OrigemDoFoco[\s\S]*?\n\}/)?.[0] ?? "";
    expect(sentinela, "função OrigemDoFoco").not.toBe("");
    expect(sentinela).toMatch(/useLayoutEffect\(/);
    expect(sentinela).toMatch(/aoAbrir\(\)/);
    expect(sentinela).toMatch(/return null/);
  });
});

describe.each([
  ["dialog.tsx", "DialogContent", "DialogPrimitive"],
  ["sheet.tsx", "SheetContent", "SheetPrimitive"],
] as const)("R4 · %s", (arquivo, componente, primitiva) => {
  const fonte = ler("components", "ui", arquivo);
  const assinatura = fonte.match(new RegExp(String.raw`function ${componente}\(\{[\s\S]*?\}: React\.ComponentProps`))?.[0] ?? "";
  const conteudo = fonte.match(new RegExp(String.raw`<${primitiva}\.Content[\s\S]*?\n\s{6}>`))?.[0] ?? "";

  it("importa o hook e o chama dentro do componente", () => {
    expect(fonte).toMatch(/import \{[^}]*\buseRetornoDoFoco\b[^}]*\} from "@\/components\/ui\/use-retorno-do-foco"/);
    expect(fonte).toMatch(/const retornoDoFoco = useRetornoDoFoco\(\)/);
  });

  it("desestrutura onCloseAutoFocus (não chega ao Content pelo ...props); a captura NÃO usa onOpenAutoFocus", () => {
    expect(assinatura, `assinatura de ${componente}`).not.toBe("");
    expect(assinatura).toMatch(/\bonCloseAutoFocus\b/);
    expect(assinatura).not.toMatch(/\bonOpenAutoFocus\b/);
    expect(conteudo).not.toMatch(/retornoDoFoco\.aoAbrir/);
  });

  it("o Content recebe um onCloseAutoFocus que chama o do chamador ANTES do do hook", () => {
    expect(conteudo, `<${primitiva}.Content …>`).not.toBe("");
    const fechar = conteudo.match(/onCloseAutoFocus=\{\(event\) => \{([\s\S]*?)\}\}/)?.[1] ?? "";
    expect(fechar, "onCloseAutoFocus").not.toBe("");
    expect(fechar.indexOf("onCloseAutoFocus?.(event)")).toBeGreaterThan(-1);
    expect(fechar.indexOf("retornoDoFoco.aoFechar(event)")).toBeGreaterThan(fechar.indexOf("onCloseAutoFocus?.(event)"));
    // O handler vem antes do `{...props}`, que não o sobrescreve mais.
    expect(conteudo.indexOf("onCloseAutoFocus=")).toBeLessThan(conteudo.indexOf("{...props}"));
  });

  it("o sentinela OrigemDoFoco é o PRIMEIRO filho do Content, antes de {children}", () => {
    expect(fonte).toMatch(/import \{ OrigemDoFoco, useRetornoDoFoco \} from "@\/components\/ui\/use-retorno-do-foco"/);
    const corpo = fonte.match(new RegExp(String.raw`<${primitiva}\.Content[\s\S]*?\n\s{6}>\s*([\s\S]*?)\{children\}`))?.[1] ?? "";
    expect(corpo.trim()).toBe("<OrigemDoFoco aoAbrir={retornoDoFoco.aoAbrir} />");
  });
});

describe("R4 · fronteiras", () => {
  it("não existe alert-dialog em components/ui (nada mais a cobrir)", () => {
    expect(fs.existsSync(path.join(SRC, "components", "ui", "alert-dialog.tsx"))).toBe(false);
  });

  it("a invariante 91: floating-assistant.tsx continua sem importar ui/sheet", () => {
    const f = ler("components", "ai", "floating-assistant.tsx");
    for (const m of f.matchAll(/from\s+"([^"]+)"/g)) expect(m[1]).not.toBe("@/components/ui/sheet");
  });
});
