/**
 * REDESIGN-08 (A1) — o número do `Indicador` e do `StatCard` segue a largura da COLUNA DE TEXTO
 * do cartão (`@container/numero`), nunca a viewport, e nunca quebra nem é cortado.
 *
 * Sem infraestrutura de teste de componente, a prova é a varredura da FONTE sem comentários, mais
 * a conta das escadas. Dois mecanismos, os dois provados aqui:
 *  1. DEGRAUS pela largura da coluna (variável `--degrau`), calibrados para o valor TÍPICO
 *     (4 dígitos com sinal, `K4`), SEM folga — calibrar pelo pior caso encolhia os valores reais;
 *  2. TETO por valor (`min(var(--degrau), calc(100cqi / var(--numero-em)))`) — a guarda de
 *     integridade que impede o valor de ser cortado quando nem o degrau do piso cabe.
 *
 * ⛔ Medição de 2026-12-10, no Chrome do dono (Windows), build de produção: fonte real da casca
 * (Inter; `font-family` computado `-apple-system, BlinkMacSystemFont, Inter, "Inter Fallback",
 * "Segoe UI", system-ui, sans-serif`), peso 600, `tabular-nums`, tracking `-0.025em` (o MAIS LARGO
 * dos dois componentes). `KN` é a largura, em `em`, do pior caso negativo com N dígitos inteiros
 * (todos "8", o algarismo mais largo, e centavos), montado por `piorCaso(N)` — nenhum valor em
 * dinheiro é escrito no código versionado. `FOLGA` cobre a fonte da Apple, que não se mede no
 * Windows, e vale SÓ no teto por valor — que é a garantia de não cortar.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  COLUNA_DO_NUMERO,
  FOLGA,
  FONTE_DO_NUMERO,
  FONTE_DO_NUMERO_COM_TETO,
  TAMANHO_DO_NUMERO_DO_INDICADOR,
  TAMANHO_DO_NUMERO_DO_STATCARD,
  estiloDoNumero,
  fonteDoNumero,
  larguraEmDoValor,
  valorSemQuebra,
} from "@/components/shared/numero-do-cartao";
import { formatUsd } from "@/lib/ai/constants";
import { formatCurrency } from "@/lib/format";
import { SRC, semComentarios } from "./ler-tokens";

const K4 = 6.3375;
const K6 = 7.581;
const K8 = 9.069;

/** Pior caso sintético: negativo, N dígitos inteiros "8" e centavos "88", formatado pelo Intl. */
const piorCaso = (inteiros: number) => formatCurrency(-Number(`${"8".repeat(inteiros)}.88`));

const ler = (...partes: string[]) =>
  semComentarios(fs.readFileSync(path.join(SRC, ...partes), "utf8"));

/** Piso (a classe de `--degrau` sem prefixo) e degraus (a mesma com variante de contêiner `numero`). */
function escada(classes: string) {
  const piso = [...classes.matchAll(/(?:^|\s)\[--degrau:([\d.]+)rem\]/g)].map((m) => Number(m[1]));
  const degraus = [
    ...classes.matchAll(/(?:^|\s)@min-\[([\d.]+)rem\]\/numero:\[--degrau:([\d.]+)rem\]/g),
  ].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
  return { piso, degraus };
}

/** Limite de cada degrau: o menor múltiplo de ¼ rem em que 4 dígitos com sinal (K4) cabem. */
const limiteDoDegrau = (tamanhoRem: number) => Math.ceil((tamanhoRem * 16 * K4) / 4) / 4;

describe("A1 · a escada de tamanhos", () => {
  const indicador = escada(TAMANHO_DO_NUMERO_DO_INDICADOR);
  const statCard = escada(TAMANHO_DO_NUMERO_DO_STATCARD);

  it("a varredura leu um piso e degraus (anti-tautologia)", () => {
    expect(indicador.piso).toHaveLength(1);
    expect(statCard.piso).toHaveLength(1);
    expect(indicador.degraus.length).toBeGreaterThanOrEqual(3);
    expect(statCard.degraus.length).toBeGreaterThanOrEqual(3);
  });

  it("FOLGA e as constantes medidas são as declaradas", () => {
    expect(FOLGA).toBe(1.08);
    expect(COLUNA_DO_NUMERO).toBe("@container/numero");
  });

  it("cada degrau cabe 4 dígitos com sinal (K4) no próprio limite", () => {
    for (const { x, y } of [...indicador.degraus, ...statCard.degraus]) {
      expect(y * 16 * K4, `${y}rem em ${x}rem`).toBeLessThanOrEqual(x * 16);
    }
  });

  it("o limite de cada degrau é o menor múltiplo de ¼ rem que cabe (calibrado, não folgado)", () => {
    for (const { x, y } of [...indicador.degraus, ...statCard.degraus]) {
      expect(x, `${y}rem`).toBe(limiteDoDegrau(y));
    }
  });

  it("degraus crescem com a largura", () => {
    for (const { degraus } of [indicador, statCard]) {
      for (let i = 1; i < degraus.length; i += 1) {
        expect(degraus[i].x).toBeGreaterThan(degraus[i - 1].x);
        expect(degraus[i].y).toBeGreaterThan(degraus[i - 1].y);
      }
    }
    // E o primeiro degrau é maior que o piso.
    expect(indicador.degraus[0].y).toBeGreaterThan(indicador.piso[0]);
    expect(statCard.degraus[0].y).toBeGreaterThan(statCard.piso[0]);
  });

  it("topo do Indicador é 1,75rem e o do StatCard 1,5rem; piso ≥ 0,875rem", () => {
    expect(indicador.degraus.at(-1)?.y).toBe(1.75);
    expect(statCard.degraus.at(-1)?.y).toBe(1.5);
    expect(indicador.piso[0]).toBeGreaterThanOrEqual(0.875);
    expect(statCard.piso[0]).toBeGreaterThanOrEqual(0.875);
  });

  it("a escada medida do Indicador é a do ruling T1b (piso 1rem; 7,25 · 8 · 9,75 · 11,25rem)", () => {
    expect(indicador.piso).toEqual([1]);
    expect(indicador.degraus).toEqual([
      { x: 7.25, y: 1.125 },
      { x: 8, y: 1.25 },
      { x: 9.75, y: 1.5 },
      { x: 11.25, y: 1.75 },
    ]);
  });

  it("nenhuma classe da escada usa prefixo de viewport", () => {
    for (const classes of [TAMANHO_DO_NUMERO_DO_INDICADOR, TAMANHO_DO_NUMERO_DO_STATCARD]) {
      expect(classes).not.toMatch(/(?:^|\s)(?:max-)?(?:sm|md|lg|xl|2xl):/);
    }
  });
});

describe("A1 · larguraEmDoValor (tabela medida, Inter 600 tnum)", () => {
  it("o pior caso de 8 dígitos fica a ±1% de K8", () => {
    const largura = larguraEmDoValor(piorCaso(8));
    expect(Math.abs(largura - K8) / K8).toBeLessThanOrEqual(0.01);
  });

  it("o pior caso de 4 dígitos fica a ±1% de K4", () => {
    const largura = larguraEmDoValor(piorCaso(4));
    expect(Math.abs(largura - K4) / K4).toBeLessThanOrEqual(0.01);
  });

  it("o pior caso de 6 dígitos fica a ±1% de K6", () => {
    const largura = larguraEmDoValor(piorCaso(6));
    expect(Math.abs(largura - K6) / K6).toBeLessThanOrEqual(0.01);
  });

  it("formatCurrency (Intl) produz a forma medida: sinal, R$, espaço inseparável, milhar e vírgula", () => {
    expect(piorCaso(8)).toMatch(/^-R\$ 8{2}\.8{3}\.8{3},8{2}$/);
    expect(piorCaso(4)).toMatch(/^-R\$ 8\.8{3},8{2}$/);
  });

  it("caractere fora da tabela conta 0,75em (erra para menor, nunca para estourar)", () => {
    // 5 letras fora da tabela: 5 × (0,75 − 0,025).
    expect(larguraEmDoValor("água!")).toBeCloseTo(5 * 0.725, 6);
    expect(larguraEmDoValor("")).toBe(0);
  });

  it("a máscara do olho é mais curta que qualquer valor em dinheiro", () => {
    expect(larguraEmDoValor("R$ ••••")).toBeLessThan(larguraEmDoValor(formatCurrency(0)));
  });
});

describe("A1 · valorSemQuebra", () => {
  it("dinheiro do Intl (espaço inseparável), contagem e data não têm espaço comum", () => {
    expect(valorSemQuebra(piorCaso(8))).toBe(true);
    expect(valorSemQuebra(piorCaso(1))).toBe(true);
    expect(valorSemQuebra("3/5")).toBe(true);
    expect(valorSemQuebra("15/12/2026")).toBe(true);
  });

  it("dólar de /ia/consumo (formatUsd) também não tem espaço comum", () => {
    expect(valorSemQuebra(formatUsd(0.0086))).toBe(true);
    expect(valorSemQuebra(formatUsd(12345.678))).toBe(true);
    expect(formatUsd(0.0086)).toBe("US$\u00a00,008600");
  });

  it("texto com espaço comum pode quebrar nos espaços", () => {
    expect(valorSemQuebra("Beber água")).toBe(false);
    expect(valorSemQuebra("15 dia(s)")).toBe(false);
  });
});

describe("A1 · o teto por valor", () => {
  it("o teto é min(var(--degrau), calc(100cqi / var(--numero-em))) e o sem teto é o degrau", () => {
    expect(FONTE_DO_NUMERO_COM_TETO.replace(/\s/g, "")).toBe(
      "[font-size:min(var(--degrau),calc(100cqi/var(--numero-em)))]",
    );
    expect(FONTE_DO_NUMERO).toBe("[font-size:var(--degrau)]");
  });

  it("valor sem espaço usa o teto e recebe --numero-em = largura × FOLGA", () => {
    const valor = piorCaso(8);
    expect(fonteDoNumero(valor)).toBe(FONTE_DO_NUMERO_COM_TETO);
    expect(estiloDoNumero(valor)).toEqual({ "--numero-em": larguraEmDoValor(valor) * FOLGA });
  });

  it("valor com espaço comum não tem teto nem variável", () => {
    expect(fonteDoNumero("Beber água")).toBe(FONTE_DO_NUMERO);
    expect(estiloDoNumero("Beber água")).toBeUndefined();
  });

  it("o valor típico (4 dígitos) só é encolhido pelo teto a menos de FOLGA do limite do degrau", () => {
    const valor = piorCaso(4);
    const emDoValor = larguraEmDoValor(valor) * FOLGA;
    for (const { x, y } of escada(TAMANHO_DO_NUMERO_DO_INDICADOR).degraus) {
      // Na coluna do limite, o teto escolhe um tamanho entre y/FOLGA e y (nunca acima do degrau)...
      const doTeto = Math.min(y * 16, (x * 16) / emDoValor);
      expect(doTeto, `${y}rem`).toBeLessThanOrEqual(y * 16);
      expect(doTeto, `${y}rem`).toBeGreaterThanOrEqual((y * 16) / FOLGA - 1e-9);
      // ...e com FOLGA de coluna a mais, o valor típico cabe no degrau inteiro.
      expect((x * 16 * FOLGA) / emDoValor, `${y}rem`).toBeGreaterThanOrEqual(y * 16);
    }
  });
});

describe("A1 · Indicador (varredura da fonte)", () => {
  const fonte = ler("components", "shared", "painel", "indicador.tsx");
  const paragrafosDoNumero = [...fonte.matchAll(/<p\b[^>]*data-numero-do-cartao[^>]*>[\s\S]*?<\/p>/g)].map(
    (m) => m[0],
  );
  const dinheiro = paragrafosDoNumero.find((p) => p.includes("R$ ••••")) ?? "";
  const semDinheiro = paragrafosDoNumero.find((p) => p.includes("valor.semDinheiro")) ?? "";

  it("a varredura leu os dois parágrafos de número (anti-tautologia)", () => {
    expect(paragrafosDoNumero).toHaveLength(2);
    expect(dinheiro).toContain("valor");
    expect(semDinheiro).toContain("valor.semDinheiro");
  });

  it("a coluna `min-w-0 flex-1` é o contêiner do número", () => {
    expect(fonte).toMatch(/className=\{cn\("min-w-0 flex-1[^"]*",\s*COLUNA_DO_NUMERO\)\}/);
  });

  it("os dois ramos usam a escada do Indicador, o tamanho por valor e nenhum break-words", () => {
    for (const p of [dinheiro, semDinheiro]) {
      expect(p).toContain("TAMANHO_DO_NUMERO_DO_INDICADOR");
      expect(p).toContain("fonteDoNumero(");
      expect(p).toContain("estiloDoNumero(");
      expect(p).toContain("font-semibold");
      expect(p).toContain("tabular-nums");
      expect(p).toContain("leading-[1.1]");
      expect(p).not.toContain("break-words");
      expect(p).not.toMatch(/\btext-(?:2xl|\[)/);
    }
  });

  it("só o ramo de dinheiro tem whitespace-nowrap, e só para valor sem espaço", () => {
    expect(dinheiro).toContain("whitespace-nowrap");
    expect(dinheiro).toMatch(/valorSemQuebra\(valor\)\s*&&\s*"whitespace-nowrap"/);
    expect(semDinheiro).not.toContain("whitespace-nowrap");
  });

  it("a máscara `R$ ••••` fica dentro do parágrafo do número", () => {
    expect(dinheiro).toContain("R$ ••••");
  });

  it("com o olho fechado o tamanho é SÓ o degrau: o teto do valor escondido não vaza pela máscara", () => {
    // O teto é calculado sobre o valor REAL; a máscara fixa herdava esse teto e saía menor quanto
    // mais dígitos o valor escondido tinha — a ordem de grandeza aparecia pelo tamanho da fonte.
    expect(dinheiro).toContain("fonteDoNumero(valor)");
    expect(dinheiro).toContain("group-data-[ocultar=true]/olho:[font-size:var(--degrau)]");
  });

  it("a variante do olho fechado sobrevive ao `cn()` junto com o teto (grupos distintos do tailwind-merge)", async () => {
    const { cn } = await import("@/lib/utils");
    const resultado = cn(
      TAMANHO_DO_NUMERO_DO_INDICADOR,
      FONTE_DO_NUMERO_COM_TETO,
      "group-data-[ocultar=true]/olho:[font-size:var(--degrau)]",
    ).split(/\s+/);
    expect(resultado).toContain(FONTE_DO_NUMERO_COM_TETO);
    expect(resultado).toContain("group-data-[ocultar=true]/olho:[font-size:var(--degrau)]");
  });

  it("INDICADOR_PEQUENO_NO_CELULAR não muda mais o tamanho do texto", () => {
    const constante = /export const INDICADOR_PEQUENO_NO_CELULAR\s*=\s*([^;]*);/.exec(fonte)?.[1] ?? "";
    expect(constante).toContain("max-sm:");
    expect(constante).not.toContain("text-[");
    expect(constante).not.toContain(".text-2xl");
    // O padding e o `hidden` das linhas pequenas continuam.
    expect(constante).toContain("max-sm:[&>div]:p-2.5");
    expect(constante).toContain("max-sm:[&_p.text-xs]:hidden");
  });
});

describe("A1 · StatCard (varredura da fonte)", () => {
  const fonte = ler("components", "shared", "stat-card.tsx");
  const numero = /<p\b[^>]*data-numero-do-cartao[^>]*>[\s\S]*?<\/p>/.exec(fonte)?.[0] ?? "";

  it("a varredura leu o parágrafo do número (anti-tautologia)", () => {
    expect(numero).toContain("{value}");
  });

  it("a coluna `min-w-0 flex-1` é o contêiner do número", () => {
    expect(fonte).toMatch(/className=\{cn\("min-w-0 flex-1[^"]*",\s*COLUNA_DO_NUMERO\)\}/);
  });

  it("o valor usa a escada do StatCard, o tamanho por valor e nenhum break-words", () => {
    expect(numero).toContain("TAMANHO_DO_NUMERO_DO_STATCARD");
    expect(numero).toContain("fonteDoNumero(value)");
    expect(numero).toContain("estiloDoNumero(value)");
    expect(numero).toContain("font-semibold");
    expect(numero).toContain("tabular-nums");
    expect(numero).not.toContain("break-words");
    expect(numero).not.toMatch(/\btext-(?:2xl|\[)/);
  });

  it("whitespace-nowrap só quando valorSemQuebra(value)", () => {
    expect(numero).toMatch(/valorSemQuebra\(value\)\s*&&\s*"whitespace-nowrap"/);
    expect([...numero.matchAll(/whitespace-nowrap/g)]).toHaveLength(1);
  });
});

describe("A1 · ninguém sobrescreve o tamanho do número por viewport", () => {
  const DONOS = new Set([
    path.join("components", "shared", "painel", "indicador.tsx"),
    path.join("components", "shared", "stat-card.tsx"),
    path.join("components", "shared", "numero-do-cartao.ts"),
  ]);

  function arquivos(pasta: string): string[] {
    return fs.readdirSync(pasta, { withFileTypes: true }).flatMap((e) => {
      const caminho = path.join(pasta, e.name);
      if (e.isDirectory()) return arquivos(caminho);
      return /\.(?:ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [caminho] : [];
    });
  }

  const alvos = arquivos(SRC).filter((f) => !DONOS.has(path.relative(SRC, f)));

  it("a varredura leu o código-fonte (anti-tautologia)", () => {
    expect(alvos.length).toBeGreaterThan(300);
  });

  it("nenhum arquivo usa `[&_.text-2xl]` nem `[&_[data-numero-do-cartao]]` com variante de viewport", () => {
    const viewport = /(?:max-)?(?:sm|md|lg|xl|2xl):(?:[^\s"'`]*:)?\[&_(?:\.text-2xl|\[data-numero-do-cartao\])/;
    const infratores = alvos.filter((f) => viewport.test(semComentarios(fs.readFileSync(f, "utf8"))));
    expect(infratores.map((f) => path.relative(SRC, f))).toEqual([]);
  });

  it("o `cn()` (tailwind-merge) mantém a escada e a fonte do número juntas", async () => {
    const { cn } = await import("@/lib/utils");
    const resultado = cn(TAMANHO_DO_NUMERO_DO_INDICADOR, FONTE_DO_NUMERO_COM_TETO, "leading-[1.1]");
    for (const classe of TAMANHO_DO_NUMERO_DO_INDICADOR.split(/\s+/)) {
      expect(resultado.split(/\s+/), classe).toContain(classe);
    }
    expect(resultado.split(/\s+/)).toContain(FONTE_DO_NUMERO_COM_TETO);
  });
});
