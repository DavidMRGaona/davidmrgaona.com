/**
 * Conmutador de tema (plan 5.3.1). La clase `dark`/`light` va en `div.theme`
 * (no en `html` ni en `body`). El script en línea de `div.theme` ya fijó
 * clases y fondo antes de pintar; aquí se enlazan el botón y su etiqueta.
 */
import { localArea, readStored, writeStored } from './storage.ts'
import {
  THEME_KEY,
  backgroundFor,
  footerIconFor,
  iconFor,
  labelFor,
  oppositeTheme,
  parseTheme,
  themeFromClasses,
  type Theme,
} from './theme-state.ts'

function applyTheme(
  root: HTMLElement,
  button: HTMLElement,
  theme: Theme
): void {
  // `replace` conserva la posición de la clase (`theme dark no-sidebar`)
  const other: Theme = oppositeTheme(theme)
  if (root.classList.contains(other)) root.classList.replace(other, theme)
  else root.classList.add(theme)
  document.body.style.backgroundColor = backgroundFor(theme)

  const label = button.querySelector('span')
  if (label) label.textContent = labelFor(theme)

  const image = button.querySelector('img')
  const source =
    iconFor(theme) === 'moon' ? image?.dataset.moonSrc : image?.dataset.sunSrc
  if (image && source) image.src = source

  for (const icon of document.querySelectorAll<HTMLImageElement>(
    'footer.footer img[data-dark-src][data-light-src]'
  )) {
    const footerSource = footerIconFor(theme, {
      dark: icon.dataset.darkSrc,
      light: icon.dataset.lightSrc,
    })
    if (footerSource) icon.src = footerSource
  }
}

function init(): void {
  const root = document.querySelector<HTMLElement>('div.theme')
  const button = document.querySelector<HTMLElement>('button.theme-switcher')
  if (!root || !button) return

  // Sin valor guardado no se aplica ni se escribe nada (como el original).
  const saved = parseTheme(readStored(localArea, THEME_KEY))
  if (saved) applyTheme(root, button, saved)

  button.addEventListener('click', () => {
    const next = oppositeTheme(
      themeFromClasses(root.classList.contains('dark'))
    )
    writeStored(localArea, THEME_KEY, next)
    applyTheme(root, button, next)
  })
}

init()
