/**
 * Hamburguesa de escritorio (plan 5.3.4): alterna `collapsed` en `div.theme` y
 * guarda el estado en `sessionStorage['sidebar']` (decisión D3).
 */
import { SIDEBAR_KEY, sidebarModeFor } from './sidebar-state.ts'
import { sessionArea, writeStored } from './storage.ts'

function init(): void {
  const root = document.querySelector<HTMLElement>('div.theme')
  const button = document.querySelector<HTMLElement>(
    'header.file-header button.desktop-only'
  )
  if (!root || !button) return

  button.addEventListener('click', () => {
    const collapsed = root.classList.toggle('collapsed')
    writeStored(sessionArea, SIDEBAR_KEY, sidebarModeFor(collapsed))
  })
}

init()
