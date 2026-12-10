"use client"

import * as React from "react"

/**
 * Decisão pura: ao fechar, o foco volta ao elemento que o tinha ao abrir?
 *
 * Só quando o foco SERIA PERDIDO (sem elemento ativo, no `<body>` ou dentro do conteúdo que
 * fecha). Se o dono pôs o foco noutro controle (clicou fora, num diálogo não modal), o foco fica
 * onde ele pôs. Elementos entram como objetos estruturais para a regra ser testável em `node`.
 *
 * `alvoConectado`: o `FocusScope` também despacha o evento de fechamento no cleanup SIMULADO do
 * StrictMode (dev), com o contêiner ainda no documento. O fechamento real vem depois do desmonte,
 * com o contêiner solto. Com o alvo conectado não há fechamento: não rouba o foco nem zera a origem.
 */
export function deveDevolverFoco({
  prevenido,
  alvoConectado,
  guardado,
  ativo,
  corpo,
  dentroDoConteudo,
}: {
  prevenido: boolean
  alvoConectado: boolean
  guardado: { isConnected: boolean } | null
  ativo: object | null
  corpo: object
  dentroDoConteudo: boolean
}): boolean {
  if (prevenido || alvoConectado) return false
  if (!guardado || guardado === corpo || !guardado.isConnected) return false
  return ativo === null || ativo === corpo || dentroDoConteudo
}

/**
 * Decisão pura: o elemento focado agora deve virar a origem do foco?
 *
 * Sim quando ainda não há origem guardada, ou quando o foco está FORA de um diálogo (um controle
 * de verdade, mesmo que reste uma origem velha de um diálogo desmontado sem evento de fechamento).
 * Não quando já há origem e o foco está dentro de um diálogo: é o `autoFocus` de um filho, ou a
 * segunda passada do StrictMode, e sobrescrever perderia a origem real.
 */
export function deveGuardarOrigem({
  guardado,
  ativoDentroDeDialogo,
}: {
  guardado: object | null
  ativoDentroDeDialogo: boolean
}): boolean {
  return guardado === null || !ativoDentroDeDialogo
}

/**
 * Devolve o foco a quem abriu o diálogo ou a gaveta.
 *
 * O `Dialog` modal do Radix só devolve o foco ao `triggerRef`, que existe apenas quando abre por
 * um `<DialogTrigger>`. Aqui quase tudo é controlado (`open` + `onOpenChange`, atalho, evento da
 * barra de ações) e o `preventDefault` dele impede o `FocusScope` de restaurar o foco: ele caía no
 * `<body>`.
 *
 * A origem NÃO se captura no `onOpenAutoFocus`: o `FocusScope` só despacha esse evento se o foco
 * ainda não estiver dentro do conteúdo, e um filho com `autoFocus` (a busca, ~25 diálogos) já o
 * moveu na fase de layout. Por isso a captura é de `OrigemDoFoco`, um sentinela que as primitivas
 * põem como PRIMEIRO filho do conteúdo: a layout effect dele roda antes do `commitMount` do
 * `autoFocus` dos irmãos seguintes. `aoFechar` roda no `onCloseAutoFocus`.
 *
 * O "dentro do conteúdo" sai do `target` do evento, que é o próprio contêiner do conteúdo, sem
 * precisar de ref nas primitivas.
 */
export function useRetornoDoFoco() {
  const origemRef = React.useRef<HTMLElement | null>(null)

  const aoAbrir = React.useCallback(() => {
    const ativo = document.activeElement
    if (
      !deveGuardarOrigem({
        guardado: origemRef.current,
        ativoDentroDeDialogo: ativo?.closest('[role="dialog"]') != null,
      })
    ) {
      return
    }
    origemRef.current = ativo instanceof HTMLElement ? ativo : null
  }, [])

  const aoFechar = React.useCallback((evento: Event) => {
    const alvo = evento.target
    const alvoConectado = alvo instanceof Node && alvo.isConnected
    // Fechamento simulado (StrictMode): nada a fazer, e a origem continua guardada.
    if (alvoConectado) return
    const guardado = origemRef.current
    origemRef.current = null
    const devolver = deveDevolverFoco({
      prevenido: evento.defaultPrevented,
      alvoConectado,
      guardado,
      ativo: document.activeElement,
      corpo: document.body,
      dentroDoConteudo: alvo instanceof Node && alvo.contains(document.activeElement),
    })
    if (devolver && guardado) {
      evento.preventDefault()
      guardado.focus({ preventScroll: true })
    }
  }, [])

  return { aoAbrir, aoFechar }
}

/**
 * Sentinela que não renderiza nada: as primitivas o põem como PRIMEIRO filho do conteúdo. A layout
 * effect dele guarda a origem do foco antes de qualquer `autoFocus` dos irmãos seguintes (as
 * layout effects rodam em ordem de árvore).
 */
export function OrigemDoFoco({ aoAbrir }: { aoAbrir: () => void }) {
  React.useLayoutEffect(() => {
    aoAbrir()
  }, [aoAbrir])
  return null
}
