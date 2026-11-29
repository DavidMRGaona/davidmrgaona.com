/** Lógica pura de la búsqueda de `/blog/` (sin DOM). */

import type { SearchEntry } from '../lib/search-index.ts'

export type { SearchEntry }

export interface YearGroup {
  readonly year: string
  readonly items: readonly SearchEntry[]
}

export interface HighlightParts {
  readonly before: string
  readonly match: string
  readonly after: string
}

/**
 * Quita las marcas diacríticas carácter a carácter (descomposición Unicode y
 * retirada de las marcas combinadas): `Introducción` -> `Introduccion`. La
 * longitud no cambia, de modo que las posiciones del texto plegado valen para
 * el original. Un carácter cuyo plegado no ocupa lo mismo se deja como está.
 */
export function foldDiacritics(text: string): string {
  let folded = ''
  for (const char of text) {
    const plain = char.normalize('NFD').replace(/\p{M}/gu, '')
    folded += plain.length === char.length ? plain : char
  }
  return folded
}

/**
 * Palabras en minúsculas y sin diacríticos separadas por `\W+`:
 * `Introducción` -> `introduccion`. Los símbolos y la puntuación separan.
 */
export function tokenize(text: string): string[] {
  return foldDiacritics(text.normalize('NFC'))
    .toLowerCase()
    .split(/\W+/)
    .filter((token) => token !== '')
}

/**
 * Un documento coincide si cada término de la consulta es prefijo de alguna
 * palabra de su título o sus tags. Sin términos no coincide nada.
 */
export function matchesQuery(entry: SearchEntry, terms: string[]): boolean {
  if (terms.length === 0) return false
  const words = tokenize(`${entry.title} ${entry.tags.join(' ')}`)
  return terms.every((term) => words.some((word) => word.startsWith(term)))
}

/** Documentos que coinciden, en el orden recibido. */
export function filterEntries(
  entries: readonly SearchEntry[],
  query: string
): SearchEntry[] {
  const terms = tokenize(query)
  return entries.filter((entry) => matchesQuery(entry, terms))
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Reparto del título para resaltar la coincidencia (`Post.js:22-43`): busca la
 * consulta literal sin distinguir mayúsculas ni diacríticos y toma
 * `query.length` caracteres del título (con su acento original).
 */
export function highlightParts(
  title: string,
  query: string
): HighlightParts | null {
  if (!query) return null
  const text = title.normalize('NFC')
  const needle = foldDiacritics(query.normalize('NFC'))
  const start = foldDiacritics(text).search(
    new RegExp(escapeRegExp(needle), 'i')
  )
  if (start === -1) return null
  const end = start + needle.length
  return {
    before: text.slice(0, start),
    match: text.slice(start, end),
    after: text.slice(end),
  }
}

/** Año de una fecha larga (`date.split(', ')[1]`). */
export function yearOfDate(date: string): string {
  return date.split(', ')[1] ?? 'undefined'
}

/** Agrupa por año (descendente numérico) conservando el orden dentro del año. */
export function groupByYear(entries: readonly SearchEntry[]): YearGroup[] {
  const groups = new Map<string, SearchEntry[]>()
  for (const entry of entries) {
    const year = yearOfDate(entry.date)
    const group = groups.get(year)
    if (group) group.push(entry)
    else groups.set(year, [entry])
  }
  return [...groups.entries()]
    .sort(([a], [b]) => Number(b) - Number(a))
    .map(([year, items]) => ({ year, items }))
}

/** `May 02, 2023` -> `May 02` (`Post.js:14-20`); vacío si no hay fecha. */
export function shortDate(date: string): string {
  if (!date) return ''
  const parts = date.split(' ')
  parts.pop()
  parts[0] = (parts[0] ?? '').slice(0, 3)
  return parts.join(' ').slice(0, -1)
}

/** Ruta de un post del índice. */
export function entryHref(entry: SearchEntry): string {
  return `/${entry.slug}/`
}

/** Valida el JSON descargado: descarta lo que no tenga la forma esperada. */
export function parseIndex(data: unknown): SearchEntry[] {
  if (!Array.isArray(data)) return []
  const entries: SearchEntry[] = []
  for (const item of data as unknown[]) {
    if (typeof item !== 'object' || item === null) continue
    const { slug, title, tags, date } = item as Record<string, unknown>
    if (typeof slug !== 'string' || typeof title !== 'string') continue
    entries.push({
      slug,
      title,
      tags: Array.isArray(tags)
        ? (tags as unknown[]).filter(
            (tag): tag is string => typeof tag === 'string'
          )
        : [],
      date: typeof date === 'string' ? date : '',
    })
  }
  return entries
}
