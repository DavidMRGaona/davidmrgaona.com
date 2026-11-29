/**
 * Lógica pura del estado de la barra lateral (plan 5.3.3, 5.3.4 y decisión
 * D3). Claves de `sessionStorage`: `sidebar` (`collapsed` | `expanded`, solo se
 * escribe al pulsar la hamburguesa) y `categories` (JSON con los nombres de las
 * categorías abiertas). La ausencia de clave significa "sin estado".
 */

export const SIDEBAR_KEY = 'sidebar'
export const CATEGORIES_KEY = 'categories'

export type SidebarMode = 'collapsed' | 'expanded'

/** Valor de `sidebar` según la clase `collapsed` de `div.theme`. */
export function sidebarModeFor(collapsed: boolean): SidebarMode {
  return collapsed ? 'collapsed' : 'expanded'
}

/** Solo `collapsed` y `expanded` son válidos; el resto se ignora. */
export function parseSidebarMode(raw: string | null): SidebarMode | null {
  return raw === 'collapsed' || raw === 'expanded' ? raw : null
}

export interface CategoryState {
  name: string
  open: boolean
}

/** Valor de `categories` con los nombres de las categorías abiertas. */
export function serializeOpenCategories(
  categories: readonly CategoryState[]
): string {
  return JSON.stringify(
    categories
      .filter((category) => category.open)
      .map((category) => category.name)
  )
}

/** Lista guardada; `null` si falta, no es JSON o no es una lista de textos. */
export function parseOpenCategories(raw: string | null): string[] | null {
  if (raw === null) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (
      Array.isArray(value) &&
      value.every((item): item is string => typeof item === 'string')
    ) {
      return value
    }
  } catch {
    // JSON corrupto: se ignora
  }
  return null
}

/**
 * Categorías abiertas tras restaurar la lista guardada: las guardadas más las
 * del post actual (la auto-expansión se aplica encima y no borra nada de la
 * lista guardada). Sin lista guardada devuelve `null`: la página se queda como
 * la emite el build.
 */
export function resolveOpenCategories(
  categories: readonly { name: string; current: boolean }[],
  saved: readonly string[] | null
): CategoryState[] | null {
  if (saved === null) return null
  return categories.map((category) => ({
    name: category.name,
    open: category.current || saved.includes(category.name),
  }))
}
