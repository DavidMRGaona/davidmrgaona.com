import {
  UTTERANCES_ORIGIN,
  UTTERANCES_SRC,
  setThemeMessage,
  utterancesAttributes,
  utterancesTheme,
} from './comments-core.ts'
import { themeFromClasses, type Theme } from './theme-state.ts'

/** Tema activo: el de `div.theme` (también cuando no hay valor guardado). */
function activeTheme(root: Element | null): Theme {
  return themeFromClasses(root?.classList.contains('dark') ?? false)
}

/** Añade el script de utterances al `div` de `section#comments` (una vez). */
function appendComments(box: Element, root: Element | null): void {
  const script = document.createElement('script')
  script.async = true
  script.src = UTTERANCES_SRC
  for (const [name, value] of utterancesAttributes(
    utterancesTheme(activeTheme(root))
  )) {
    script.setAttribute(name, value)
  }
  box.appendChild(script)
}

/**
 * Al conmutar el tema, avisa al iframe del widget (`set-theme`) sin
 * recargarlo. Si el iframe aún no existe, el widget conserva el tema con el
 * que se cargó.
 */
function followTheme(box: Element, root: Element): void {
  let current = activeTheme(root)
  new MutationObserver(() => {
    const next = activeTheme(root)
    if (next === current) return
    current = next
    const frame = box.querySelector<HTMLIFrameElement>(
      'iframe.utterances-frame'
    )
    frame?.contentWindow?.postMessage(setThemeMessage(next), UTTERANCES_ORIGIN)
  }).observe(root, { attributes: true, attributeFilter: ['class'] })
}

const box = document.querySelector('section#comments > div')
if (box && !document.getElementById('utterances')) {
  const root = document.querySelector('div.theme')
  appendComments(box, root)
  if (root) followTheme(box, root)
}
