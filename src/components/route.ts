/**
 * Utilidades puras de ruta. Reproducen lo que hacía el sitio original:
 * `activeClassName` de Gatsby (coincidencia exacta, sin `partiallyActive`) y la
 * regla de rutas sin barra lateral (`Layout.js:35`).
 */

/** Normaliza una ruta: decodifica, garantiza barra inicial y barra final. */
export function normalizePath(path: string): string {
  let value = path
  try {
    value = decodeURI(path)
  } catch {
    // ruta con secuencias % inválidas: se compara tal cual
  }
  if (value === '') return '/'
  if (!value.startsWith('/')) value = `/${value}`
  return value.endsWith('/') ? value : `${value}/`
}

/** Enlace activo: la ruta actual coincide exactamente con el destino. */
export function isActive(pathname: string, href: string): boolean {
  return normalizePath(pathname) === normalizePath(href)
}

/** Rutas sin barra lateral: contienen `/notes` o `/resume` en cualquier punto. */
export function hasSidebar(pathname: string): boolean {
  return !(pathname.includes('/notes') || pathname.includes('/resume'))
}
