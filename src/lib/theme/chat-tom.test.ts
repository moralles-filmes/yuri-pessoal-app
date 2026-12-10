/**
 * REDESIGN-08 · A6 — o tom secundário do chat segue o FUNDO onde o texto é desenhado.
 *
 * A `ChatView` aparece em dois lugares com fundos diferentes: em `/ia` o texto cai DIRETO na
 * névoa (`muted-on-fog` é a cor feita para isso) e no painel flutuante cai sobre a sobreposição
 * sólida/de vidro (`muted-foreground`). Uma única classe não serve aos dois: o cinza da névoa no
 * painel claro é escuro demais para o tema, e o cinza do painel na névoa escura reprova.
 * A raiz da vista declara `--chat-secundario` e todo texto secundário a lê.
 *
 * Duas partes: (1) o CÓDIGO — quem usa a variável, e a exceção declarada; (2) as CONTAS — a
 * variável resolvida em cada ramo, sobre os fundos reais desse ramo, nos dois temas.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";
import { compor, contraste, lerCor } from "./contraste";
import { claro, escuro, SRC, semComentarios } from "./ler-tokens";

const MINIMO = 4.5;

/** Fonte sem comentários e sem CRLF (o Edit deste repo grava CRLF em alguns arquivos). */
function fonte(...partes: string[]): string {
  return semComentarios(fs.readFileSync(path.join(SRC, ...partes), "utf8").replace(/\r\n/g, "\n"));
}

const chat = fonte("components", "ai", "chat-client.tsx");
const vazio = fonte("components", "ai", "vazio-da-conversa.tsx");
const frase = fonte("components", "ai", "frase-de-gasto.tsx");

/** Só o corpo de `ChatView` (do `export function ChatView` ao próximo `export`). */
const chatView = (() => {
  const inicio = chat.indexOf("export function ChatView(");
  expect(inicio, "ChatView existe").toBeGreaterThanOrEqual(0);
  const fim = chat.indexOf("\nexport ", inicio + 10);
  return chat.slice(inicio, fim < 0 ? undefined : fim);
})();

const VAR = "text-(--chat-secundario)";

/** A abertura `<tag …>` mais próxima ANTES da âncora (que é única na `ChatView`). */
function aberturaDe(tag: string, ancora: string): string {
  expect(chatView.split(ancora).length - 1, `âncora «${ancora}» tem de ser única`).toBe(1);
  const alvo = chatView.indexOf(ancora);
  const i = chatView.lastIndexOf(`<${tag}`, alvo);
  expect(i, `nenhum <${tag}> antes de «${ancora}»`).toBeGreaterThanOrEqual(0);
  const fim = chatView.indexOf(">", i);
  return chatView.slice(i, fim + 1);
}

const classesDe = (abertura: string) =>
  (/className="([^"]*)"/.exec(abertura)?.[1] ?? "").split(/\s+/).filter(Boolean);

describe("A6 · o código: a variável nasce na raiz e o texto secundário a lê", () => {
  it("a raiz da ChatView define --chat-secundario por ramo (compacto × cheio)", () => {
    expect(chatView).toMatch(
      /return \(\s*<div\s+className=\{cn\(\s*"flex min-h-0 flex-col gap-4",\s*compacto \? "\[--chat-secundario:var\(--muted-foreground\)\]" : "\[--chat-secundario:var\(--muted-on-fog\)\]",?\s*\)\}\s*>/,
    );
  });

  const NA_VISTA: ReadonlyArray<readonly [string, string, string]> = [
    ["linha dos especialistas", "p", "{linhaDeEspecialistas(b.especialistas)}"],
    ["escrevendo…", "span", "escrevendo…"],
    ["Cancelada…", "p", "Cancelada. O trecho"],
    ["aviso de Cruzar módulos", "p", "Ligue 'Cruzar módulos'"],
    ["Enter envia…", "div", "<span id={idDoAtalho}>"],
  ];

  it.each(NA_VISTA)("%s usa text-(--chat-secundario), nenhum cinza fixo", (_nome, tag, ancora) => {
    const abertura = aberturaDe(tag, ancora);
    const classes = classesDe(abertura);
    expect(classes, abertura).toContain(VAR);
    expect(classes, abertura).not.toContain("text-muted-on-fog");
    expect(classes, abertura).not.toContain("text-muted-foreground");
  });

  it("a FraseDeGasto da vista recebe a classe por className", () => {
    expect(chatView).toMatch(
      /<FraseDeGasto id=\{idDoGasto\} className="text-\(--chat-secundario\)" \/>/,
    );
  });

  it("e o cn a deixa VENCER a cor própria da frase (precedência provada chamando cn)", () => {
    const base = /cn\(\s*"([^"]*)"/.exec(frase)?.[1];
    expect(base, "classe base lida de frase-de-gasto.tsx").toBeTruthy();
    expect(base).toContain("text-muted-on-fog");
    const resultado = cn(base, "text-(--chat-secundario)").split(/\s+/);
    expect(resultado).toContain(VAR);
    expect(resultado).not.toContain("text-muted-on-fog");
    // O tamanho (text-xs) é de OUTRO grupo do twMerge e sobrevive.
    expect(resultado).toContain("text-xs");
  });

  it("o vazio da conversa passa [&_p]:text-(--chat-secundario) ao EmptyState", () => {
    const classes = /<EmptyState[\s\S]*?className="([^"]*)"/.exec(vazio)?.[1] ?? "";
    expect(classes.split(/\s+/)).toContain("[&_p]:text-(--chat-secundario)");
    // A variante não é engolida pela mesclagem com a base do EmptyState.
    const base = /cn\(\s*"([^"]*)"/.exec(fonte("components", "shared", "empty-state.tsx"))?.[1] ?? "";
    expect(cn(base, classes).split(/\s+/)).toContain("[&_p]:text-(--chat-secundario)");
  });

  it("nenhum texto da ChatView sobrou em cinza fixo, salvo as duas exceções declaradas", () => {
    const resto = chatView
      .replace(/<span className="text-xs font-normal text-foreground\/\d+">\{a\.descricao\}<\/span>/, "")
      .replace(/placeholder=\{[^}]*\}/, "");
    expect(resto).not.toMatch(/text-muted-on-fog/);
    expect(resto).not.toMatch(/text-muted-foreground/);
  });

  it("exceção 1: a descrição dos atalhos fica sobre a PÍLULA, em foreground com alfa, não na variável", () => {
    const abertura = aberturaDe("span", "{a.descricao}");
    const classes = classesDe(abertura);
    expect(classes.some((c) => /^text-foreground\/\d+$/.test(c)), abertura).toBe(true);
    expect(classes).not.toContain(VAR);
    expect(classes).not.toContain("text-muted-foreground");
    // E o botão que a contém é, de fato, a pílula (variant outline).
    const botao = chatView.lastIndexOf("<Button", chatView.indexOf("{a.descricao}"));
    expect(chatView.slice(botao, chatView.indexOf(">", botao))).toContain('variant="outline"');
  });

  it("exceção 2: o placeholder fica dentro do ladrilho do compositor", () => {
    const ladrilho = chatView.indexOf("MATERIAL_LADRILHO)}>");
    const campo = chatView.indexOf("<Textarea");
    const fimLadrilho = chatView.indexOf("</Button>\n        </div>", ladrilho);
    expect(ladrilho).toBeGreaterThan(0);
    expect(campo).toBeGreaterThan(ladrilho);
    expect(campo).toBeLessThan(fimLadrilho);
    expect(fonte("components", "ui", "textarea.tsx")).toContain("placeholder:text-muted-foreground");
  });
});

// ---------------------------------------------------------------------------------------------
// As contas
// ---------------------------------------------------------------------------------------------

type Tema = ReadonlyMap<string, string>;
const TEMAS: Array<[string, Tema]> = [
  ["claro", claro],
  ["escuro", escuro],
];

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

function comAlfa(cor: string, alfa: number): string {
  const { rgb } = lerCor(cor);
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alfa})`;
}

const razao = (r: number) => (Math.round(r * 100) / 100).toFixed(2).replace(".", ",");

/** O alfa que o código DIZ: lido da classe, nunca repetido aqui. */
function alfaDaDescricao(): number {
  const classe = classesDe(aberturaDe("span", "{a.descricao}")).find((c) => /^text-foreground\/\d+$/.test(c));
  expect(classe, "classe text-foreground/NN da descrição").toBeTruthy();
  return Number(classe!.split("/")[1]) / 100;
}

/** `/ia`: o texto cai DIRETO na névoa — a base e cada mancha composta sobre ela. */
function fundosDaPagina(tema: Tema): Array<[string, string]> {
  const base = valor(tema, "fog-base");
  const lista: Array<[string, string]> = [["fog-base", base]];
  for (const k of [1, 2, 3]) lista.push([`fog-${k} sobre a base`, compor(valor(tema, `fog-${k}`), base)]);
  return lista;
}

/** Painel: sólido da sobreposição e o vidro forte composto sobre a base e sobre cada mancha. */
function fundosDoPainel(tema: Tema): Array<[string, string]> {
  const base = valor(tema, "fog-base");
  const forte = valor(tema, "glass-strong");
  const lista: Array<[string, string]> = [
    ["popover-solid", valor(tema, "popover-solid")],
    ["glass-strong sobre a base", compor(forte, base)],
  ];
  for (const k of [1, 2, 3]) {
    lista.push([`glass-strong sobre fog-${k}`, compor(forte, compor(valor(tema, `fog-${k}`), base))]);
  }
  return lista;
}

describe("A6 · as contas: a variável de cada ramo sobre os fundos desse ramo", () => {
  it("anti-tautologia: as listas de fundos têm o tamanho esperado e o alfa foi lido", () => {
    for (const [, tema] of TEMAS) {
      expect(fundosDaPagina(tema)).toHaveLength(4);
      expect(fundosDoPainel(tema)).toHaveLength(5);
    }
    expect(alfaDaDescricao()).toBeGreaterThan(0);
    expect(alfaDaDescricao()).toBeLessThan(1);
  });

  for (const [nomeTema, tema] of TEMAS) {
    describe(nomeTema, () => {
      it("/ia: muted-on-fog (o ramo cheio) sobre a base e cada mancha >= 4,5:1", () => {
        const cor = valor(tema, "muted-on-fog");
        for (const [rotulo, fundo] of fundosDaPagina(tema)) {
          const r = contraste(cor, fundo);
          expect(r, `${nomeTema} · muted-on-fog sobre ${rotulo}: ${razao(r)}:1`).toBeGreaterThanOrEqual(MINIMO);
        }
      });

      it("painel: muted-foreground (o ramo compacto) sobre a sobreposição >= 4,5:1", () => {
        const cor = valor(tema, "muted-foreground");
        for (const [rotulo, fundo] of fundosDoPainel(tema)) {
          const r = contraste(cor, fundo);
          expect(r, `${nomeTema} · muted-foreground sobre ${rotulo}: ${razao(r)}:1`).toBeGreaterThanOrEqual(MINIMO);
        }
      });

      it("descrição do atalho: foreground no alfa da classe, sobre pill e pill-strong, na página e no painel >= 4,5:1", () => {
        const alfa = alfaDaDescricao();
        const texto = comAlfa(valor(tema, "foreground"), alfa);
        const fundos = [...fundosDaPagina(tema), ...fundosDoPainel(tema)];
        for (const [rotulo, fundo] of fundos) {
          for (const material of ["pill", "pill-strong"]) {
            const botao = compor(valor(tema, material), fundo);
            const r = contraste(compor(texto, botao), botao);
            expect(
              r,
              `${nomeTema} · foreground/${Math.round(alfa * 100)} sobre ${material} em ${rotulo}: ${razao(r)}:1`,
            ).toBeGreaterThanOrEqual(MINIMO);
          }
        }
      });

      it("placeholder: muted-foreground sobre o ladrilho do compositor, na página e no painel >= 4,5:1", () => {
        const cor = valor(tema, "muted-foreground");
        for (const [rotulo, fundo] of [...fundosDaPagina(tema), ...fundosDoPainel(tema)]) {
          const ladrilho = compor(valor(tema, "tile"), fundo);
          const r = contraste(cor, ladrilho);
          expect(r, `${nomeTema} · placeholder sobre tile em ${rotulo}: ${razao(r)}:1`).toBeGreaterThanOrEqual(MINIMO);
        }
      });
    });
  }
});
