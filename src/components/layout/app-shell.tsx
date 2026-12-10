"use client";

import * as React from "react";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { BarraDeAcoes } from "./barra-de-acoes";
import { FloatingAssistant } from "@/components/ai/floating-assistant";
import type { CantoDoBotao } from "@/lib/ai/painel";
import { SIDEBAR_COOKIE, SIDEBAR_HIDDEN_COOKIE } from "./sidebar-cookies";

/**
 * Casca do app (autenticado): sidebar (desktop) + header + área de conteúdo.
 *
 * São DOIS estados independentes, ambos semeados pelo servidor (cookie, sem flash) e
 * persistidos a cada toggle:
 *
 * - `collapsed` — a sidebar vira uma faixa só de ícones. Botão no rodapé dela.
 * - `hidden`    — a sidebar some por completo e o conteúdo ocupa a largura toda. O botão
 *                 fica no Header justamente porque, escondida, a sidebar não tem onde
 *                 abrigar o controle de voltar.
 */
export function AppShell({
  email,
  displayName,
  unreadCount = 0,
  defaultCollapsed = false,
  defaultHidden = false,
  cantoDoAssistente = "direita",
  assistenteOculto = false,
  children,
}: {
  email?: string | null;
  displayName?: string | null;
  unreadCount?: number;
  defaultCollapsed?: boolean;
  defaultHidden?: boolean;
  /** 18-F Bloco 2 — semeados pelo servidor, mantidos pelo próprio botão depois. */
  cantoDoAssistente?: CantoDoBotao;
  assistenteOculto?: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const [hidden, setHidden] = React.useState(defaultHidden);

  const toggle = React.useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      document.cookie = `${SIDEBAR_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      return next;
    });
  }, []);

  const toggleHidden = React.useCallback(() => {
    setHidden((prev) => {
      const next = !prev;
      document.cookie = `${SIDEBAR_HIDDEN_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      return next;
    });
  }, []);

  return (
    <div
      className="flex min-h-svh pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
      // A7 — a borda direita da sidebar, para o assistente do canto esquerdo parar a 16 px dela e
      // não por cima de "Recolher". Os três valores são os `w-0`, `w-[4.75rem]` e `w-64` do aside.
      // Sem transição: a do aside é de `width`, e uma no botão trocaria a da mola (`PRESSAO`).
      style={
        {
          "--largura-da-sidebar": hidden ? "0px" : collapsed ? "4.75rem" : "16rem",
        } as React.CSSProperties
      }
    >
      {/*
        PRIMEIRO elemento focável do documento, e por isso fora da ordem visual: no DOM a
        sidebar vem antes do Header, então quem navega por teclado atravessava os 20 links
        do menu, o botão de recolher e os controles do topo antes de chegar ao conteúdo —
        em TODA navegação, nas 63 telas. Invisível ao mouse (`sr-only`), aparece ao receber
        foco. O `tabIndex={-1}` no `<main>` é obrigatório: link de âncora move a rolagem,
        mas só move o FOCO se o alvo for focável — sem ele o Tab seguinte voltaria ao topo.
      */}
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
      >
        Pular para o conteúdo
      </a>
      <Sidebar collapsed={collapsed} onToggleCollapse={toggle} hidden={hidden} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          email={email}
          displayName={displayName}
          unreadCount={unreadCount}
          sidebarHidden={hidden}
          onToggleSidebar={toggleHidden}
        />
        <main
          id="conteudo"
          tabIndex={-1}
          className="flex-1 px-4 pt-6 pb-[calc(var(--recuo-barra-acoes)+1.5rem)] outline-none sm:px-6 lg:px-8"
        >
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      {/*
        18-F Bloco 2 / 09-G. Fora do `<main>` e por último: o que vem por último no DOM agora é a
        barra de ações (Buscar, Novo lançamento e o assistente). `position: fixed` não depende do
        lugar no DOM para se posicionar, mas depende dele para a ORDEM DE FOCO — e uma barra ou
        botão que entra antes do conteúdo faria o Tab passar por ele em toda tela, antes de
        qualquer coisa que o dono veio fazer.
      */}
      <BarraDeAcoes>
        <FloatingAssistant canto={cantoDoAssistente} oculto={assistenteOculto} />
      </BarraDeAcoes>
    </div>
  );
}
