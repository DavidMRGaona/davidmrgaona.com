/** Lógica pura del tema (plan 5.3.1); sin acceso al DOM. */

export type Theme = 'dark' | 'light'

export const THEME_KEY = 'theme'

const BACKGROUNDS: Record<Theme, string> = {
  dark: '#272727',
  light: 'white',
}

const LABELS: Record<Theme, string> = {
  dark: 'Dark',
  light: 'Light',
}

/** Solo `dark` y `light` son válidos; cualquier otro valor se ignora. */
export function parseTheme(raw: string | null): Theme | null {
  return raw === 'dark' || raw === 'light' ? raw : null
}

/** Tema que resulta de pulsar el conmutador (`Layout.js:49-51`). */
export function oppositeTheme(current: Theme): Theme {
  return current === 'dark' ? 'light' : 'dark'
}

/** Tema activo según las clases de `div.theme` (oscuro si tiene `dark`). */
export function themeFromClasses(hasDarkClass: boolean): Theme {
  return hasDarkClass ? 'dark' : 'light'
}

/** Color de fondo de `body` para el tema (`Layout.js:18,24`). */
export function backgroundFor(theme: Theme): string {
  return BACKGROUNDS[theme]
}

/** Texto del conmutador: indica el tema activo (`FileHeader.js:31`). */
export function labelFor(theme: Theme): string {
  return LABELS[theme]
}

/** `moon` con el tema oscuro, `sun` con el claro (`FileHeader.js:32`). */
export function iconFor(theme: Theme): 'moon' | 'sun' {
  return theme === 'dark' ? 'moon' : 'sun'
}

/**
 * Ruta del icono del pie para el tema, o `null` si el icono no tiene
 * variantes por tema (`data-dark-src` / `data-light-src`).
 */
export function footerIconFor(
  theme: Theme,
  sources: { dark?: string | undefined; light?: string | undefined }
): string | null {
  if (!sources.dark || !sources.light) return null
  return theme === 'dark' ? sources.dark : sources.light
}
