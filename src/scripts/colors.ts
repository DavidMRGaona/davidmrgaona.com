/**
 * Color primario y desplegable (plan 5.3.2). `--primary` se escribe en
 * `document.documentElement` y se guarda en `localStorage['primary']`.
 */
import {
  PRIMARY_KEY,
  colorByName,
  colorName,
  dropdownColors,
  parsePrimary,
} from './colors-state.ts'
import { localArea, readStored, writeStored } from './storage.ts'

function renderColor(button: HTMLElement, primary: string): void {
  const label = button.querySelector(':scope > span')
  if (label) label.textContent = colorName(primary)

  const swatch = button.querySelector<HTMLElement>(':scope > .color > span')
  if (swatch) swatch.style.background = primary

  const dropdown = button.querySelector('.colors-dropdown')
  if (!dropdown) return
  dropdown.replaceChildren(
    ...dropdownColors(primary).map((item) => {
      const selection = document.createElement('div')
      selection.className = 'color-selection'
      const name = document.createElement('span')
      name.textContent = item.name
      const color = document.createElement('div')
      color.className = 'color'
      const dot = document.createElement('span')
      dot.style.background = item.color
      color.append(dot)
      selection.append(name, color)
      return selection
    })
  )
}

function init(): void {
  const button = document.querySelector<HTMLElement>('button.colors')
  if (!button) return

  // El script de `<head>` ya fijó `--primary`; aquí solo se actualiza la UI.
  const saved = parsePrimary(readStored(localArea, PRIMARY_KEY))
  if (saved) renderColor(button, saved)

  button.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null
    const selection = target?.closest('.color-selection')
    if (selection) {
      const name = selection.querySelector('span')?.textContent ?? null
      const chosen = colorByName(name)
      if (chosen) {
        document.documentElement.style.setProperty('--primary', chosen.color)
        writeStored(localArea, PRIMARY_KEY, chosen.color)
        renderColor(button, chosen.color)
      }
    }
    // El clic en una opción burbujea hasta el botón y lo cierra (como hoy).
    button.classList.toggle('open')
  })

  // Clic fuera: escucha `mousedown`, no `click` (`Colors.js:15-30`).
  document.addEventListener('mousedown', (event) => {
    if (!(event.target instanceof Node) || !button.contains(event.target)) {
      button.classList.remove('open')
    }
  })
}

init()
