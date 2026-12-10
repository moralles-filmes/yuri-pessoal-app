/**
 * Anúncios do arraste (dnd-kit) em pt-BR, para o leitor de tela.
 *
 * O padrão da biblioteca fala inglês e lê o `id` do item ("Picked up draggable item 3f2a…"), que
 * aqui é um uuid: ruído para quem ouve. Estas frases são curtas e NUNCA interpolam `active.id` nem
 * `over.id`. Puro e sem `"use client"`: só `import type`, nenhum runtime entra na casca (invariante 91).
 */
import type { DndContextProps } from "@dnd-kit/core";

export const INSTRUCAO_DE_ARRASTAR =
  "Para mover, pressione Espaço ou Enter. Use as setas para escolher o destino, Espaço ou Enter para soltar e Esc para cancelar.";

export const ACESSIBILIDADE_DO_ARRASTAR: NonNullable<DndContextProps["accessibility"]> = {
  screenReaderInstructions: { draggable: INSTRUCAO_DE_ARRASTAR },
  announcements: {
    onDragStart: () => "Item selecionado para mover.",
    onDragOver: ({ over }) => (over ? "Sobre um destino." : "Fora de um destino."),
    onDragEnd: ({ over }) => (over ? "Item solto." : "Item solto fora de um destino."),
    onDragCancel: () => "Movimento cancelado.",
  },
};
