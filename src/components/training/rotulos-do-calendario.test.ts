/**
 * REDESIGN-07-C · D4 — os calendários de Treinos dizem estado e hoje em palavras.
 * Dados sintéticos; `hoje` injetado.
 */
import { describe, expect, it } from "vitest";
import {
  dataPorExtenso,
  rotuloDaCelulaDoMes,
  rotuloDaColunaDaSemana,
  rotuloDeAdicionar,
  rotuloDeDescanso,
  statusExibido,
  textoDaColunaDaSemana,
  nomeNoCalendario,
  textoDaTroca,
} from "./rotulos-do-calendario";
import { textoDoDiaDaConsistencia } from "./rotulos-da-consistencia";
import { rotuloDoChipDeSerie } from "./session/rotulos-da-sessao";
import type { ConsistencyDay } from "@/lib/training/dashboards";
import { termosProibidosEm, VOCABULARIO_DE_COBRANCA } from "@/lib/tone/vocabulary";

const HOJE = "2026-10-11";
const treino = (scheduledDate: string, status: "planejado" | "concluido" | "nao_realizado" = "planejado") => ({
  entryKind: "treino",
  scheduledDate,
  status,
});
const descanso = (scheduledDate: string) => ({ entryKind: "descanso", scheduledDate, status: "planejado" as const });

describe("G2 — descanso nunca vira atrasado nem hoje", () => {
  it("descanso passado, de hoje e futuro: sempre 'descanso'", () => {
    expect(statusExibido(descanso("2026-10-01"), HOJE)).toBe("descanso");
    expect(statusExibido(descanso(HOJE), HOJE)).toBe("descanso");
    expect(statusExibido(descanso("2026-10-20"), HOJE)).toBe("descanso");
  });

  it("treino continua passando pela derivação de sempre", () => {
    expect(statusExibido(treino("2026-10-01"), HOJE)).toBe("atrasado");
    expect(statusExibido(treino(HOJE), HOJE)).toBe("hoje");
    expect(statusExibido(treino("2026-10-20"), HOJE)).toBe("planejado");
    expect(statusExibido(treino("2026-10-01", "concluido"), HOJE)).toBe("concluido");
  });
});

describe("a data escrita, não ISO", () => {
  it("dia da semana e data por extenso, sem depender do fuso", () => {
    expect(dataPorExtenso("2026-10-11")).toBe("Domingo, 11 de outubro de 2026");
    expect(dataPorExtenso("2026-03-02")).toBe("Segunda-feira, 2 de março de 2026");
    expect(dataPorExtenso("2024-02-29")).toBe("Quinta-feira, 29 de fevereiro de 2024");
  });

  it("botão de adicionar e de descanso dizem a data e se é hoje", () => {
    expect(rotuloDeAdicionar("2026-10-12", HOJE)).toBe("Adicionar treino em Segunda-feira, 12 de outubro de 2026");
    expect(rotuloDeAdicionar(HOJE, HOJE)).toBe("Adicionar treino em Domingo, 11 de outubro de 2026 (hoje)");
    expect(rotuloDeDescanso(HOJE, HOJE, false)).toMatch(/^Marcar descanso em .*\(hoje\)$/);
    expect(rotuloDeDescanso("2026-10-12", HOJE, true)).toMatch(/^Desmarcar descanso em Segunda-feira/);
  });

  it("coluna da semana: hoje dito em palavra; outro dia, só a data", () => {
    expect(textoDaColunaDaSemana(HOJE, HOJE)).toBe("Domingo, 11 de outubro de 2026 (hoje)");
    expect(textoDaColunaDaSemana("2026-10-10", HOJE)).toBe("Sábado, 10 de outubro de 2026");
  });
});

describe("a célula do mês diz cada treino e o status dele", () => {
  it("hoje, treino com status, descanso neutro", () => {
    expect(
      rotuloDaCelulaDoMes(HOJE, HOJE, "2026-10", [
        { ...treino(HOJE), nome: "Superior A" },
        { ...descanso(HOJE), nome: "Descanso" },
      ]),
    ).toBe("Domingo, 11 de outubro de 2026 (hoje) · Superior A: hoje · descanso. Adicionar treino");
  });

  it("descanso passado não diz 'atrasado'; dia de outro mês diz 'fora do mês'", () => {
    const texto = rotuloDaCelulaDoMes("2026-09-30", HOJE, "2026-10", [{ ...descanso("2026-09-30"), nome: "Descanso" }]);
    expect(texto).toBe("Quarta-feira, 30 de setembro de 2026 · fora do mês · descanso. Adicionar treino");
    expect(texto).not.toMatch(/atrasad/i);
  });

  it("dia vazio diz 'nada planejado'", () => {
    expect(rotuloDaCelulaDoMes("2026-10-12", HOJE, "2026-10", [])).toBe(
      "Segunda-feira, 12 de outubro de 2026 · nada planejado. Adicionar treino",
    );
  });
});

describe("consistência e chips de série", () => {
  const dia = (over: Partial<ConsistencyDay>): ConsistencyDay => ({
    date: HOJE,
    state: "treinado",
    sessions: 1,
    volumeKg: 0,
    workouts: [],
    isToday: false,
    ...over,
  });

  it("dia com treino, hoje, e dia que ainda vai chegar", () => {
    expect(textoDoDiaDaConsistencia(HOJE, dia({ workouts: ["Superior A"] }), HOJE)).toBe(
      "11/10 (hoje): Treino registrado — Superior A",
    );
    expect(textoDoDiaDaConsistencia("2026-10-12", undefined, HOJE)).toBe("12/10: ainda vai chegar");
    expect(textoDoDiaDaConsistencia("2026-10-09", dia({ date: "2026-10-09", state: "livre", sessions: 0 }), HOJE)).toBe(
      "09/10: Dia livre",
    );
  });

  it("chip de série diz o estado, não só o número", () => {
    expect(rotuloDoChipDeSerie({ setNumber: 3, isWarmup: false, status: "concluida" })).toBe("Série 3, concluída");
    expect(rotuloDoChipDeSerie({ setNumber: 1, isWarmup: true, status: "pulada" })).toBe("Série 1 de aquecimento, pulada");
    expect(rotuloDoChipDeSerie({ setNumber: 4, isWarmup: false, status: "pendente" })).toBe("Série 4, pendente");
  });
});

describe("troca do treino do dia no calendário", () => {
  const base = { workoutId: "peito", workoutName: "Peito", title: null };

  it("mostra o que foi feito e diz o que estava planejado", () => {
    const trocado = { ...base, performed: { workoutId: "costas", workoutName: "Costas" } };
    expect(nomeNoCalendario(trocado)).toBe("Costas");
    expect(textoDaTroca(trocado)).toBe("no lugar de Peito");
  });

  it("sem troca, o nome é o planejado e não há texto de troca", () => {
    expect(nomeNoCalendario(base)).toBe("Peito");
    expect(textoDaTroca(base)).toBeNull();
  });
});

describe("coluna da semana: o nome acessível diz cada coisa planejada", () => {
  it("sem entradas: data, hoje e 'nada planejado', sem sufixo de botão", () => {
    expect(rotuloDaColunaDaSemana(HOJE, HOJE, [])).toBe(
      "Domingo, 11 de outubro de 2026 (hoje) · nada planejado",
    );
  });

  const quatro = [
    { ...treino("2026-10-12"), nome: "Superior A" },
    { ...treino("2026-10-12", "concluido"), nome: "Inferior B (no lugar de Peito)" },
    { ...treino("2026-10-01"), nome: "Costas" },
    { ...descanso("2026-10-12"), nome: "Descanso" },
  ];

  it("lista as quatro: treino como 'nome: status', descanso como 'descanso'", () => {
    expect(rotuloDaColunaDaSemana("2026-10-12", HOJE, quatro)).toBe(
      "Segunda-feira, 12 de outubro de 2026 · " +
        "Superior A: planejado · Inferior B (no lugar de Peito): concluído · Costas: atrasado · descanso",
    );
  });

  it("não é botão (sem 'Adicionar treino') e não usa vocabulário de cobrança", () => {
    const texto = rotuloDaColunaDaSemana("2026-10-12", HOJE, quatro);
    expect(texto).not.toMatch(/Adicionar treino/);
    expect(termosProibidosEm(texto, VOCABULARIO_DE_COBRANCA)).toEqual([]);
  });
});
