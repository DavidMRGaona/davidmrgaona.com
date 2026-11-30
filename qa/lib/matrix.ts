/**
 * Única fuente de verdad de la matriz de páginas, temas, anchos, colores y
 * estados. Las especificaciones (captura, DOM, estilos, comportamiento) y los
 * scripts solo leen de aquí.
 */

import { TARGET } from './env.ts'

export type Theme = 'dark' | 'light'

/** Reloj fijo: ningún post "nuevo" frente a posts "nuevos" (badge ¡Nuevo!). */
export const CLOCK_DEFAULT = '2026-11-29T10:00:00Z'
export const CLOCK_BADGE = '2023-08-20T10:00:00Z'

export type Hydration =
  | 'home' // texto de seguidores de GitHub
  | 'projects' // .stars img
  | 'post' // section#comments
  | 'search' // input de búsqueda con el valor de la consulta
  | 'generic' // solo div.theme

export interface PageDef {
  /** Identificador usado en los nombres de archivo (sin guiones: '-' separa campos). */
  id: string
  /** Ruta tal como la sirve la referencia (URL antigua en tags y categorías). */
  url: string
  /**
   * Ruta equivalente en Astro cuando difiere de la de la referencia (tags y
   * categorías con acentos, plan 3.8). Con TARGET=astro la página se carga en
   * esta ruta, pero el nombre de la captura no cambia: se compara con la
   * referencia tomada en la URL antigua.
   */
  astroUrl?: string
  clock: string
  hydration: Hydration
  /** Consulta de búsqueda esperada en el input (solo hydration 'search'). */
  searchQuery?: string
  /** Estado HTTP esperado de la navegación (404 en la página de error). */
  status?: number
}

export const PAGES: PageDef[] = [
  { id: 'home', url: '/', clock: CLOCK_BADGE, hydration: 'home' },
  { id: 'blog', url: '/blog/', clock: CLOCK_BADGE, hydration: 'generic' },
  { id: 'notes', url: '/notes/', clock: CLOCK_DEFAULT, hydration: 'generic' },
  { id: 'projects', url: '/projects/', clock: CLOCK_DEFAULT, hydration: 'projects' },
  { id: 'me', url: '/me/', clock: CLOCK_DEFAULT, hydration: 'generic' },
  {
    id: 'postcode',
    url: '/control-de-versiones-con-git-y-github/',
    clock: CLOCK_DEFAULT,
    hydration: 'post',
  },
  {
    id: 'postlong',
    url: '/diseno-de-sistemas-en-la-ingenieria-de-software-un-vistazo-al-futuro/',
    clock: CLOCK_DEFAULT,
    hydration: 'post',
  },
  { id: 'note', url: '/notes/que-es-un-kernel/', clock: CLOCK_DEFAULT, hydration: 'generic' },
  { id: 'tag', url: '/tags/introducci-n/', astroUrl: '/tags/introduccion/', clock: CLOCK_BADGE, hydration: 'generic' },
  { id: 'category', url: '/categories/desarrollo-web/', clock: CLOCK_BADGE, hydration: 'generic' },
  {
    id: 'searchlider',
    url: '/blog/?search=lider',
    clock: CLOCK_BADGE,
    hydration: 'search',
    searchQuery: 'lider',
  },
  {
    id: 'searchzzz',
    url: '/blog/?search=zzz',
    clock: CLOCK_BADGE,
    hydration: 'search',
    searchQuery: 'zzz',
  },
  { id: 'notfound', url: '/no-existe/', clock: CLOCK_DEFAULT, hydration: 'generic', status: 404 },
]

/** Ruta que se carga según el TARGET: la de la referencia o la de Astro. */
export const targetUrl = (def: PageDef): string =>
  TARGET === 'astro' ? (def.astroUrl ?? def.url) : def.url

export const pageById = (id: string): PageDef => {
  const found = PAGES.find((p) => p.id === id)
  if (!found) throw new Error(`Página desconocida: ${id}`)
  return found
}

export const THEMES: Theme[] = ['dark', 'light']

/** Puntos de corte reales del CSS: 800, 600, 1000 y 1350. */
export const WIDTHS = [375, 768, 1000, 1001, 1349, 1350, 1440] as const
export const VIEWPORT_HEIGHT = 900
export const DEFAULT_WIDTH = 1440

/** Valor guardado en localStorage.primary; 'none' = sin valor guardado. */
export const COLORS = ['none', '757FF8', 'ffb038', 'ff5a55', '74CF74'] as const
export type ColorId = (typeof COLORS)[number]
export const colorValue = (c: ColorId): string | null => (c === 'none' ? null : `#${c}`)

/** Páginas en las que se varía el color primario (ancho 1440, ambos temas). */
export const COLOR_PAGES = ['home', 'postcode']

/** Interacciones previas a la captura. */
export type StateId =
  | 'default'
  | 'sidebar-collapsed' // clic en la hamburguesa
  | 'categories-open' // todas las categorías abiertas
  | 'categories-closed' // tras "Contraer"
  | 'colors-open' // desplegable de colores abierto
  | 'theme-toggled' // clic en el conmutador de tema

export interface StateCase {
  page: string
  state: StateId
}

/** Estados (ancho 1440, ambos temas). */
export const STATE_CASES: StateCase[] = [
  { page: 'postcode', state: 'sidebar-collapsed' },
  { page: 'postcode', state: 'categories-open' },
  { page: 'postcode', state: 'categories-closed' },
  { page: 'postcode', state: 'colors-open' },
  { page: 'postcode', state: 'theme-toggled' },
  { page: 'home', state: 'colors-open' },
  { page: 'home', state: 'sidebar-collapsed' },
  { page: 'home', state: 'theme-toggled' },
]

export interface CaptureCase {
  name: string // {pagina}-{tema}-{color}-{ancho}-{estado} (Playwright sustituye '_' por '-' en los nombres de captura)
  page: PageDef
  theme: Theme
  color: ColorId
  width: number
  state: StateId
}

export const captureName = (
  page: string,
  theme: Theme,
  color: ColorId,
  width: number,
  state: StateId,
): string => [page, theme, color, width, state].join('-')

export function buildCaptureCases(): CaptureCase[] {
  const cases: CaptureCase[] = []
  const push = (page: PageDef, theme: Theme, color: ColorId, width: number, state: StateId) =>
    cases.push({ name: captureName(page.id, theme, color, width, state), page, theme, color, width, state })

  for (const page of PAGES) {
    for (const theme of THEMES) {
      for (const width of WIDTHS) push(page, theme, 'none', width, 'default')
    }
  }
  for (const id of COLOR_PAGES) {
    for (const theme of THEMES) {
      for (const color of COLORS.filter((c) => c !== 'none')) {
        push(pageById(id), theme, color, DEFAULT_WIDTH, 'default')
      }
    }
  }
  for (const { page, state } of STATE_CASES) {
    for (const theme of THEMES) push(pageById(page), theme, 'none', DEFAULT_WIDTH, state)
  }
  return cases
}

/** Selectores clave para los estilos computados (0.7). */
export const COMPUTED_SELECTORS = [
  'body',
  '.theme',
  '.navbar',
  '.sidebar',
  '.file-header',
  'main',
  '.footer',
  'h1',
  'article h2',
  'a.post',
  '.tags a',
  '.colors',
  '.theme-switcher',
  '.search-input',
  'p.description',
  '.container',
  'pre',
  'code',
]

/** Consultas de búsqueda de 0.6(a). */
export const SEARCH_QUERIES = [
  'lider',
  'introducción',
  'introduccion',
  'desarrollo',
  'd',
  'git hub',
  'title',
  'zzz',
  '%',
  ' ',
  '',
]

/** URLs de 0.6(d): estado HTTP y Location, sin seguir redirecciones. */
export const REDIRECT_PROBE_PATHS = [
  '/hello-world',
  '/hello-world/',
  '/notes/que-es-un-kernel',
  '/tags/introducci-n',
  '/no-existe-probe-xyz',
]

/** Respuestas fijas de la API de GitHub. */
export const GITHUB_USER = { followers: 1234 }
export const GITHUB_REPOS = [
  { name: 'davidmrgaona.com', stargazers_count: 42 },
  { name: 'GuildForge', stargazers_count: 7 },
  { name: 'guildforge-game-tables', stargazers_count: 15 },
  { name: 'guildforge-tournaments', stargazers_count: 23 },
  { name: 'glosa', stargazers_count: 156 },
]

/** Terceros bloqueados (analítica, consentimiento y comentarios). */
export const BLOCKED_HOSTS = [
  '**googletagmanager.com/**',
  '**google-analytics.com/**',
  '**cookiehub.net/**',
  '**utteranc.es/**',
  '**stats.davidmrgaona.com/**',
]
