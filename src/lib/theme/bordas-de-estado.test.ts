/**
 * REDESIGN-08 · Tarefa 3 (A3) — as bordas que carregam ESTADO medidas a 3:1.
 *
 * Borda de estado (selecionado, hoje) é informação não textual: WCAG 1.4.11 pede 3:1 contra
 * as superfícies vizinhas. A borda é `primary` no alfa da classe, pintada sobre o fundo do
 * próprio elemento; o contraste é o MENOR entre o de fora (onde o elemento pousa) e o de dentro.
 * O alfa vem da CLASSE lida no código-fonte: trocar a classe muda a medição.
 *
 * As cinco bordas de Dieta (`border-primary/30`) são decoração — o texto do próprio cartão diz
 * a situação, e `modulos-vidro.test.ts` já amarra isso. Elas não entram aqui.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROTULOS_DO_STATUS } from "@/components/training/rotulos-do-calendario";
import { compor, contraste, lerCor } from "./contraste";
import { claro, escuro, SRC, semComentarios } from "./ler-tokens";

const MINIMO = 3;

type Tema = ReadonlyMap<string, string>;

function valor(tema: Tema, nome: string): string {
  let v = tema.get(nome);
  for (let i = 0; i < 5 && v !== undefined; i += 1) {
    const alvo = v.match(/^var\(--([a-z0-9-]+)\)$/)?.[1];
    if (!alvo) return v;
    v = tema.get(alvo);
  }
  if (v === undefined) throw new Error(`token --${nome} não resolve no tema`);
  return v;
}

function lerFonte(rel: string): string {
  return semComentarios(fs.readFileSync(path.join(SRC, "..", rel), "utf8")).replace(/\r\n/g, "\n");
}

const HISTORICO = lerFonte("src/app/(app)/treinos/historico/history-client.tsx");
const CALENDARIO = lerFonte("src/app/(app)/treinos/calendario/calendar-client.tsx");

/** Alfa (0–1) de `border-primary` ou `border-primary/NN` (grupo 1 de `padrao`: o sufixo, se houver). */
function alfaDaClasse(fonte: string, padrao: RegExp, rotulo: string): number {
  const m = fonte.match(padrao);
  if (!m) throw new Error(`classe de borda não encontrada: ${rotulo}`);
  return m[1] === undefined ? 1 : Number(m[1]) / 100;
}

/** Degraus permitidos para a borda de estado: cada uma sobe ao MENOR que passa nos dois temas. */
const DEGRAUS = [0.75, 0.8, 0.9, 1] as const;

const ALFA = {
  selecionada: alfaDaClasse(HISTORICO, /selected && "border-primary(?:\/(\d+))?",/, "histórico · selecionada"),
  diaDeHoje: alfaDaClasse(HISTORICO, /date === hoje && "border-primary(?:\/(\d+))?",/, "histórico · hoje"),
  colunaDeHoje: alfaDaClasse(CALENDARIO, /isToday && "border-primary(?:\/(\d+))? bg-primary\/5"/, "calendário · coluna"),
  celulaDeHoje: alfaDaClasse(CALENDARIO, /date === hoje && "border-primary(?:\/(\d+))? bg-primary\/5"/, "calendário · célula"),
  chipHoje: alfaDaClasse(CALENDARIO, /hoje: "border-primary(?:\/(\d+))? bg-primary\/10"/, "calendário · chip"),
};

function tinta(tema: Tema, alfa: number, fundo: string): string {
  const [r, g, b] = lerCor(valor(tema, "primary")).rgb;
  return compor(`rgba(${r}, ${g}, ${b}, ${alfa})`, fundo);
}

/** Fundos de névoa aberta: a base e o centro de cada mancha. */
function nevoas(tema: Tema): Array<[string, string]> {
  const base = valor(tema, "fog-base");
  const lista: Array<[string, string]> = [["base", base]];
  for (const k of [1, 2, 3]) lista.push([`fog-${k}`, compor(valor(tema, `fog-${k}`), base)]);
  return lista;
}

const vidro = (tema: Tema, f: string) => compor(valor(tema, "glass"), f);
const ladrilho = (tema: Tema, f: string) => compor(valor(tema, "tile"), vidro(tema, f));

type Ocorrencia = {
  nome: string;
  alfa: number;
  /** Para cada névoa, devolve { fora, dentro } — o elemento pousa em `fora` e é pintado com `dentro`. */
  superficies: (tema: Tema, f: string) => { fora: string; dentro: string };
};

const OCORRENCIAS: Ocorrencia[] = [
  {
    nome: "histórico · linha selecionada direto na névoa (MATERIAL_CARTAO)",
    alfa: ALFA.selecionada,
    superficies: (t, f) => ({ fora: f, dentro: vidro(t, f) }),
  },
  {
    nome: "histórico · linha selecionada dentro de Card (MATERIAL_LADRILHO)",
    alfa: ALFA.selecionada,
    superficies: (t, f) => ({ fora: vidro(t, f), dentro: ladrilho(t, f) }),
  },
  {
    nome: "histórico · célula de hoje (transparente, dentro de Card)",
    alfa: ALFA.diaDeHoje,
    superficies: (t, f) => ({ fora: vidro(t, f), dentro: vidro(t, f) }),
  },
  {
    nome: "calendário · coluna da semana de hoje (bg-primary/5 na névoa)",
    alfa: ALFA.colunaDeHoje,
    superficies: (t, f) => ({ fora: f, dentro: tinta(t, 0.05, f) }),
  },
  {
    nome: "calendário · célula do mês de hoje (bg-primary/5 na névoa)",
    alfa: ALFA.celulaDeHoje,
    superficies: (t, f) => ({ fora: f, dentro: tinta(t, 0.05, f) }),
  },
  {
    nome: "calendário · chip hoje (bg-primary/10 sobre a célula de hoje)",
    alfa: ALFA.chipHoje,
    superficies: (t, f) => {
      const celula = tinta(t, 0.05, f);
      return { fora: celula, dentro: tinta(t, 0.1, celula) };
    },
  },
];

/** Pior ponto: o menor contraste entre todas as névoas e os dois lados da borda. */
function piorPonto(tema: Tema, o: Ocorrencia): { razao: number; onde: string } {
  let pior = { razao: Infinity, onde: "" };
  for (const [nomeNevoa, f] of nevoas(tema)) {
    const { fora, dentro } = o.superficies(tema, f);
    const borda = tinta(tema, o.alfa, dentro);
    for (const [lado, fundo] of [["fora", fora], ["dentro", dentro]] as const) {
      const razao = contraste(borda, fundo);
      if (razao < pior.razao) pior = { razao, onde: `${nomeNevoa}/${lado}` };
    }
  }
  return pior;
}

/** As ocorrências de estado que carregam a situação sozinhas (todas menos o chip de status). */
const DE_ESTADO = OCORRENCIAS.filter((o) => !o.nome.includes("chip hoje"));
const CHIP = OCORRENCIAS.find((o) => o.nome.includes("chip hoje"))!;

const passaNosDoisTemas = (o: Ocorrencia, alfa: number) =>
  [claro, escuro].every((t) => piorPonto(t, { ...o, alfa }).razao >= MINIMO);

const fmt = (n: number) => (Math.round(n * 100) / 100).toFixed(2).replace(".", ",");

describe("Tarefa 3 · bordas de estado a 3:1", () => {
  it("leu os alfas das classes e os dois temas (anti-tautologia)", () => {
    for (const a of Object.values(ALFA)) {
      expect(a).toBeGreaterThan(0);
      expect(a).toBeLessThanOrEqual(1);
    }
    expect(OCORRENCIAS).toHaveLength(6);
    expect(DE_ESTADO).toHaveLength(5);
    for (const t of [claro, escuro]) expect(nevoas(t)).toHaveLength(4);
  });

  for (const [nomeTema, tema] of [["claro", claro], ["escuro", escuro]] as const) {
    for (const o of DE_ESTADO) {
      it(`${nomeTema} · ${o.nome} >= 3:1 no pior ponto`, () => {
        const { razao, onde } = piorPonto(tema, o);
        expect(
          razao,
          `${nomeTema} · ${o.nome} (α ${o.alfa}): ${fmt(razao)}:1 < 3:1 em ${onde} — suba ao próximo degrau`,
        ).toBeGreaterThanOrEqual(MINIMO);
      });
    }
  }

  // Uma classe só por ocorrência (sem dividir por tema): o MENOR degrau da lista que passa nos dois
  // temas. A linha selecionada é UMA classe que serve à névoa e ao Card — o degrau vale para as duas.
  const grupos: Array<[string, Ocorrencia[]]> = [
    ["histórico · linha selecionada (névoa e Card)", DE_ESTADO.filter((o) => o.nome.includes("linha selecionada"))],
    ["histórico · célula de hoje", DE_ESTADO.filter((o) => o.nome.includes("célula de hoje (transparente"))],
    ["calendário · coluna de hoje", DE_ESTADO.filter((o) => o.nome.includes("coluna da semana"))],
    ["calendário · célula do mês de hoje", DE_ESTADO.filter((o) => o.nome.includes("célula do mês"))],
  ];
  it("os grupos cobrem todas as ocorrências de estado", () => {
    const todas = grupos.flatMap(([, g]) => g);
    expect(todas).toHaveLength(DE_ESTADO.length);
    for (const o of DE_ESTADO) expect(todas).toContain(o);
  });
  for (const [nome, grupo] of grupos) {
    it(`${nome}: o alfa é o MENOR degrau [0,75 · 0,80 · 0,90 · 1,00] que passa nos dois temas`, () => {
      expect(grupo.length).toBeGreaterThan(0);
      expect(new Set(grupo.map((o) => o.alfa)).size, "uma classe só").toBe(1);
      const passa = (a: number) => grupo.every((o) => passaNosDoisTemas(o, a));
      const esperado = DEGRAUS.find(passa);
      expect(esperado, "algum degrau da lista tem de passar").toBeDefined();
      expect(grupo[0].alfa).toBe(esperado);
    });
  }
});

/**
 * O CHIP `hoje` (STATUS_STYLES.hoje, bg-primary/10) fica REGISTRADO abaixo de 3:1 no tema claro
 * (a /75: 2,23:1 claro · 2,93:1 escuro, no pior ponto; mesmo a border-primary pleno só daria
 * 2,89:1 no claro, porque a borda é o mesmo azul do fundo). Aceito de propósito: a borda do chip
 * NÃO é a única portadora do estado. A redundância real é o TEXTO "Hoje": o selo da coluna de hoje
 * na semana, o rótulo do status no chip da semana e na lista (ROTULOS_DO_STATUS.hoje) e o título
 * (`title`) do chip do mês. O chip também aparece na lista, fora da coluna/célula de hoje, mas
 * ali o texto "Hoje" está escrito ao lado dele.
 */
describe("Tarefa 3 · chip de status `hoje` (registrado abaixo de 3:1, redundante)", () => {
  it("o alfa da classe é 0,75 (a régua da 09-F)", () => {
    expect(ALFA.chipHoje).toBe(0.75);
  });

  it("a coluna da semana e a célula do mês de hoje (a borda que marca o dia) passam de 3:1 nos dois temas", () => {
    for (const t of [claro, escuro]) {
      for (const o of DE_ESTADO.filter((x) => x.nome.startsWith("calendário"))) {
        expect(piorPonto(t, o).razao).toBeGreaterThanOrEqual(MINIMO);
      }
    }
    expect(CHIP.alfa).toBe(0.75);
  });

  it("o estado `hoje` sai em PALAVRA onde o chip aparece, não só em cor", () => {
    // Selo de texto na coluna da semana de hoje.
    expect(CALENDARIO).toMatch(/\{isToday && <p className="[^"]*">Hoje<\/p>\}/);
    // A coluna e a célula do mês de hoje marcam o dia por borda de estado + aria-current.
    expect(CALENDARIO).toMatch(/aria-current=\{isToday \? "date" : undefined\}/);
    expect(CALENDARIO).toMatch(/aria-current=\{date === hoje \? "date" : undefined\}/);
    // O rótulo do status é o texto "Hoje"...
    expect(ROTULOS_DO_STATUS.hoje).toBe("Hoje");
    // ...e ele é escrito: no chip da semana, na lista e no título do chip do mês.
    expect(CALENDARIO).toMatch(/<Badge[^>]*>\s*\{ROTULOS_DO_STATUS\[derived\]\}\s*<\/Badge>/);
    expect(CALENDARIO).toMatch(/<p className="truncate text-xs text-muted-foreground">\s*\{ROTULOS_DO_STATUS\[derived\]\}/);
    expect(CALENDARIO).toMatch(/title=\{ROTULOS_DO_STATUS\[status\]\}/);
  });
});
