/**
 * REDESIGN-08 · regressão da Tarefa 9 — defeito R1.
 *
 * `/treinos/hoje` a 390 px: o grupo de ações do cartão do treino de hoje era
 * `flex shrink-0 flex-wrap`. O `shrink-0` impede o grupo de encolher abaixo da largura do
 * conteúdo, então o `flex-wrap` nunca chegava a quebrar a linha: o último botão ("Criar tarefa")
 * saía da tela e era cortado pelo `overflow-hidden` do cartão.
 *
 * O projeto não tem teste de componente; a prova é por varredura do código-fonte.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SRC, semComentarios } from "./ler-tokens";

function lerFonte(abs: string): string {
  // blocos de comentário viram só as suas quebras de linha, para o número da linha continuar o do arquivo
  const bruto = fs
    .readFileSync(abs, "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ""));
  return semComentarios(bruto);
}

function arquivosTsx(dir: string): string[] {
  const saida: string[] = [];
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, item.name);
    if (item.isDirectory()) saida.push(...arquivosTsx(abs));
    else if (item.name.endsWith(".tsx")) saida.push(abs);
  }
  return saida;
}

const tokens = (classes: string) => classes.split(/\s+/).filter(Boolean);

describe("R1 — o grupo de ações do treino de hoje encolhe e quebra a linha", () => {
  const fonte = lerFonte(path.join(SRC, "app", "(app)", "treinos", "hoje", "page.tsx"));

  // o `<div>` que abre o grupo é o último `<div className="…">` antes do uso JSX do diálogo
  const usoDoDialogo = fonte.indexOf("<TodoLinkDialog\n");
  const abertura = fonte.lastIndexOf('<div className="', usoDoDialogo);
  const classes = abertura < 0 ? "" : /<div className="([^"]*)"/.exec(fonte.slice(abertura))?.[1] ?? "";

  it("encontra o contêiner do `TodoLinkDialog` do cartão de hoje", () => {
    expect(usoDoDialogo).toBeGreaterThan(0);
    expect(classes).not.toBe("");
  });

  it("o contêiner quebra a linha", () => {
    expect(tokens(classes)).toContain("flex-wrap");
  });

  it("o contêiner NÃO é impedido de encolher (sem `shrink-0`)", () => {
    expect(tokens(classes)).not.toContain("shrink-0");
  });

  it("o contêiner tem `min-w-0`, para poder ficar mais estreito que o conteúdo", () => {
    expect(tokens(classes)).toContain("min-w-0");
  });
});

describe("R1 — varredura geral: contêiner que quebra a linha não pode ter `shrink-0`", () => {
  // Pendência da regressão 08-final: avaliar. Cada exceção é ancorada em arquivo + className
  // COMPLETA (não em linha): editar o arquivo não dá falso vermelho, e trocar a className por
  // outra não herda a exceção em silêncio.
  const EXCECOES: { arquivo: string; classe: string; motivo: string }[] = [
    {
      arquivo: "app/(app)/dashboard/general-dashboard-client.tsx",
      classe: "flex shrink-0 flex-wrap items-center gap-2 self-start lg:self-auto",
      motivo: "abaixo de lg o pai é coluna e o grupo é self-start",
    },
    {
      arquivo: "app/(app)/notificacoes/notifications-client.tsx",
      classe: "flex shrink-0 flex-wrap items-center gap-1",
      motivo: "abaixo de sm o grupo estica; de sm para cima o texto é min-w-0 flex-1",
    },
    {
      arquivo: "components/shared/painel/abertura.tsx",
      classe: "flex shrink-0 flex-wrap items-center gap-2.5",
      motivo: "nenhum uso passa `acoes` hoje; trocar quando alguém tocar ali",
    },
  ];

  const chave = (arquivo: string, classe: string) => `${arquivo} :: ${classe}`;

  function varrer(): string[] {
    const achados: string[] = [];
    for (const abs of arquivosTsx(SRC)) {
      if (abs.endsWith(".test.tsx")) continue;
      const codigo = lerFonte(abs);
      const regex = /className=(?:"([^"]*)"|\{"([^"]*)"\})/g;
      for (let m = regex.exec(codigo); m; m = regex.exec(codigo)) {
        const classe = (m[1] ?? m[2] ?? "").trim();
        const lista = tokens(classe);
        if (lista.includes("shrink-0") && lista.includes("flex-wrap")) {
          const rel = path.relative(SRC, abs).split(path.sep).join("/");
          achados.push(chave(rel, classe));
        }
      }
    }
    return achados;
  }

  it("nenhum className literal junta `shrink-0` e `flex-wrap`", () => {
    const aceitas = EXCECOES.map((e) => chave(e.arquivo, e.classe));
    expect(varrer().filter((a) => !aceitas.includes(a))).toEqual([]);
  });

  it("toda exceção da lista ainda aparece na varredura (exceção obsoleta sai da lista)", () => {
    const achados = varrer();
    const obsoletas = EXCECOES.map((e) => chave(e.arquivo, e.classe)).filter(
      (c) => !achados.includes(c),
    );
    expect(
      obsoletas,
      "exceção obsoleta: o caso foi corrigido ou mudou — tire-a da lista EXCECOES",
    ).toEqual([]);
  });
});

describe("R2 — a tela do treino em andamento tem um `<h1>`, antes do primeiro `<h2>`", () => {
  const fonte = lerFonte(
    path.join(SRC, "components", "training", "session", "session-live-client.tsx"),
  );
  const h1 = [...fonte.matchAll(/<h1[\s>]/g)];

  it("existe exatamente um `<h1`", () => {
    expect(h1).toHaveLength(1);
  });

  it("o `<h1>` é o nome do treino", () => {
    const m = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(fonte);
    expect(m, "nenhum `<h1>` na tela do treino").not.toBeNull();
    expect(m?.[1] ?? "").toContain("{session.workoutName}");
  });

  it("o `<h1>` mora em `SessionHeader`", () => {
    const ini = fonte.indexOf("function SessionHeader(");
    const fim = fonte.indexOf("\nfunction ", ini + 1);
    expect(ini).toBeGreaterThan(0);
    const corpo = fonte.slice(ini, fim < 0 ? undefined : fim);
    expect(corpo).toContain("<h1");
  });

  // `SessionHeader` é declarado DEPOIS do componente da tela, então a ordem no arquivo não é a
  // da renderização: o que importa é que ele seja o primeiro filho, antes de qualquer `<h2`.
  it("todo uso de `<SessionHeader` vem antes do primeiro `<h2` (sem salto de título)", () => {
    const usos = [...fonte.matchAll(/<SessionHeader[\s>]/g)].map((m) => m.index ?? -1);
    const iH2 = fonte.indexOf("<h2");
    expect(usos.length).toBeGreaterThan(0);
    expect(iH2).toBeGreaterThanOrEqual(0);
    for (const uso of usos) expect(uso).toBeLessThan(iH2);
  });
});

describe("R3 — todo ponto de arraste tem alternativa por teclado (`KeyboardSensor`)", () => {
  // Descobre quem usa `useDraggable(`/`useSortable(`. Se o arquivo monta o `DndContext`, é nele que
  // os sensores são registrados; um item solto (sem `DndContext`) depende do arquivo do pai, que
  // este teste não sabe achar sozinho — aí o caso aparece como falha para ser tratado à mão.
  const usuarios = arquivosTsx(SRC)
    .filter((abs) => !abs.endsWith(".test.tsx"))
    .map((abs) => ({ abs, codigo: lerFonte(abs) }))
    .filter(({ codigo }) => /\buse(?:Draggable|Sortable)\(/.test(codigo));

  const rel = (abs: string) => path.relative(SRC, abs).split(path.sep).join("/");

  it("encontra os pontos de arraste do app", () => {
    expect(usuarios.length).toBeGreaterThanOrEqual(4);
  });

  it("cada arquivo com arraste monta o seu `DndContext` com `useSensors(...)`", () => {
    const semContexto = usuarios
      .filter(({ codigo }) => !/<DndContext[\s>]/.test(codigo) || !/\buseSensors\(/.test(codigo))
      .map(({ abs }) => rel(abs));
    expect(semContexto, "arquivo com arraste sem `DndContext`/`useSensors` próprios").toEqual([]);
  });

  // corpo de `useSensors(...)`, casando parênteses (não para no primeiro `;` nem no primeiro `)`)
  function corpoDoUseSensors(codigo: string): string | null {
    const ini = codigo.indexOf("useSensors(");
    if (ini < 0) return null;
    const abre = ini + "useSensors".length;
    let nivel = 0;
    for (let i = abre; i < codigo.length; i++) {
      if (codigo[i] === "(") nivel++;
      else if (codigo[i] === ")" && --nivel === 0) return codigo.slice(abre + 1, i);
    }
    return null;
  }

  it("o `useSensors(...)` de cada um inclui `KeyboardSensor`", () => {
    const semTeclado = usuarios
      .filter(({ codigo }) => {
        const corpo = corpoDoUseSensors(codigo);
        return corpo === null || !/useSensor\(\s*KeyboardSensor\b/.test(corpo);
      })
      .map(({ abs }) => rel(abs));
    expect(semTeclado, "arraste só com mouse/toque: falta `KeyboardSensor`").toEqual([]);
  });

  // `sortableKeyboardCoordinates` só devolve coordenadas se o item ativo estiver registrado como
  // droppable, e quem registra é `useSortable`. Com `useDraggable` puro ele devolve `undefined` e o
  // `KeyboardSensor` ignora a seta: o teclado "funciona" no papel e não move nada.
  it("`useDraggable` sem `useSortable` NÃO usa `sortableKeyboardCoordinates` (use o getter padrão)", () => {
    const errados = usuarios
      .filter(({ codigo }) => /\buseDraggable\(/.test(codigo) && !/\buseSortable\(/.test(codigo))
      .filter(({ codigo }) => /sortableKeyboardCoordinates/.test(corpoDoUseSensors(codigo) ?? ""))
      .map(({ abs }) => rel(abs));
    expect(
      errados,
      "sortableKeyboardCoordinates exige o item ativo registrado como droppable (só `useSortable` faz isso); " +
        "com `useDraggable` o KeyboardSensor ignora as setas. Use `useSensor(KeyboardSensor)` sem getter.",
    ).toEqual([]);
  });

  // `pointerWithin` devolve `[]` sem coordenadas de ponteiro, e um `KeyboardEvent` não as tem: o item
  // anda, mas `over` fica nulo e soltar não faz nada, em silêncio. Quem usa `pointerWithin` precisa de
  // um caminho sem ponteiro, por retângulo.
  it("quem usa `pointerWithin` tem caminho sem ponteiro (retângulo)", () => {
    // O arquivo passa a colisão por uma constante (`deteccaoDeColisao`), então o filtro olha o USO de
    // `pointerWithin` (chamada ou referência) fora das linhas de `import`, não a prop do `DndContext`.
    const semImports = (codigo: string) => codigo.replace(/^import[\s\S]*?from\s+["'][^"']+["'];?$/gm, "");
    const comPointerWithin = usuarios.filter(({ codigo }) => /\bpointerWithin\b/.test(semImports(codigo)));
    expect(comPointerWithin.length, "a varredura não achou quem usa pointerWithin (anti-tautologia)").toBeGreaterThanOrEqual(2);
    const semCaminho = comPointerWithin
      .filter(
        ({ codigo }) =>
          !/\bpointerCoordinates\s*\?\s*pointerWithin\(\s*\w+\s*\)\s*:\s*(?:rectIntersection|closestCenter|closestCorners)\(/.test(
            codigo,
          ),
      )
      .map(({ abs }) => rel(abs));
    expect(
      semCaminho,
      "pointerWithin devolve [] sem ponteiro (teclado): use " +
        "`(args) => (args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args))`",
    ).toEqual([]);
  });
});
