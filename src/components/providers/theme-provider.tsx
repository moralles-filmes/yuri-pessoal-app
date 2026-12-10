"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * `viewport.themeColor` (layout da raiz) entrega duas metas por `prefers-color-scheme`, que valem
 * até a hidratação. Como o tema é escolhido no app (e não pelo sistema), depois dela escrevemos a
 * cor do tema RESOLVIDO nas duas — e de novo quando o Next reescreve as metas ao navegar. A cor é
 * lida do CSS (`--fog-base`, a da névoa): a meta fica presa ao token sem importar nada novo nem
 * repetir o literal.
 */
function SincronizaCorDoTema() {
  React.useEffect(() => {
    function sincronizar() {
      const cor = getComputedStyle(document.documentElement)
        .getPropertyValue("--fog-base")
        .trim();
      if (!cor) return;
      document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
        // só escreve quando difere: o próprio setAttribute realimentaria o observer
        if (meta.getAttribute("content") !== cor) meta.setAttribute("content", cor);
      });
    }

    sincronizar();
    const observador = new MutationObserver(sincronizar);
    observador.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    // na navegação client-side o Next reescreve as metas com o valor do servidor
    observador.observe(document.head, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["content"],
    });
    return () => {
      observador.disconnect();
    };
  }, []);

  return null;
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <SincronizaCorDoTema />
      {children}
    </NextThemesProvider>
  );
}
