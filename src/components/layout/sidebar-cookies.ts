/**
 * Nomes dos cookies da sidebar.
 *
 * Moram aqui, SEM `"use client"` e sem imports, porque o layout do servidor os lê. No servidor,
 * todo export de um módulo `"use client"` vira referência de cliente (uma função que lança se
 * chamada): `cookies().get(SIDEBAR_COOKIE)` recebia uma função, não achava nada e a sidebar
 * voltava expandida a cada recarga. Não mova estas constantes para `app-shell.tsx`.
 */
export const SIDEBAR_COOKIE = "yuri:sidebar-collapsed";
export const SIDEBAR_HIDDEN_COOKIE = "yuri:sidebar-hidden";
