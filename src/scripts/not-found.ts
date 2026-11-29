import { hasSidebar } from '../components/route.ts'

/**
 * La 404 se sirve con barra lateral (en build no se conoce la ruta pedida):
 * en rutas sin barra lateral (`/notes`, `/resume`) se quita en cliente.
 */
function applyNoSidebar(): void {
  if (hasSidebar(location.pathname)) return
  const theme = document.querySelector('div.theme')
  if (!theme) return
  theme.classList.add('no-sidebar')
  theme.querySelector('aside.sidebar')?.remove()
  theme.querySelector('header.file-header button.desktop-only')?.remove()
}

applyNoSidebar()
