import { formatLongDate, formatShortDate, yearOf } from './dates.ts'
import { assertNoSlugCollisions, slugify } from './slugify.ts'

/** Forma mínima de una entrada de colección que necesitan estas utilidades. */
export interface EntryLike {
  readonly id: string
  readonly data: {
    readonly title: string
    readonly date: Date
    readonly description?: string | undefined
    readonly tags?: readonly string[] | undefined
    readonly categories?: readonly string[] | undefined
  }
}

/** Tag o categoría con su slug y su URL (con barra final). */
export interface TermLink {
  readonly name: string
  readonly slug: string
  readonly url: string
}

export type ContentKind = 'post' | 'note'

/** Datos de un elemento de listado, de post o de nota. */
export interface PostSummary {
  /** `entry.id`: coincide con el `slug` del frontmatter. */
  readonly id: string
  readonly kind: ContentKind
  readonly title: string
  readonly description: string | undefined
  readonly date: Date
  /** `May 02, 2023` */
  readonly dateLong: string
  /** `May 02` */
  readonly dateShort: string
  /** `2023` */
  readonly year: string
  /** `/<slug>/` para posts, `/notes/<slug>/` para notas. */
  readonly url: string
  /** Vacío si el post no declara tags (el marcado no debe pintar `div.tags`). */
  readonly tags: readonly TermLink[]
  readonly categories: readonly TermLink[]
}

export interface YearGroup<T extends { readonly year: string }> {
  readonly year: string
  readonly items: readonly T[]
}

/** Categoría con sus posts (por fecha descendente), para la barra lateral. */
export interface CategoryNode {
  readonly category: TermLink
  readonly posts: readonly PostSummary[]
}

export const postUrl = (id: string): string => `/${id}/`
export const noteUrl = (id: string): string => `/notes/${id}/`
export const tagUrl = (tag: string): string => `/tags/${slugify(tag)}/`
export const categoryUrl = (category: string): string =>
  `/categories/${slugify(category)}/`

export function toTermLink(
  name: string,
  urlOf: (name: string) => string
): TermLink {
  return { name, slug: slugify(name), url: urlOf(name) }
}

/** Fecha descendente; a igualdad de fecha, `id` ascendente. */
export function compareEntries(a: EntryLike, b: EntryLike): number {
  const byDate = b.data.date.getTime() - a.data.date.getTime()
  if (byDate !== 0) return byDate
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export function sortEntries<T extends EntryLike>(
  entries: readonly T[]
): readonly T[] {
  return [...entries].sort(compareEntries)
}

export function toSummary(entry: EntryLike, kind: ContentKind): PostSummary {
  const { title, date, description, tags, categories } = entry.data
  return {
    id: entry.id,
    kind,
    title,
    description,
    date,
    dateLong: formatLongDate(date),
    dateShort: formatShortDate(date),
    year: yearOf(date),
    url: kind === 'post' ? postUrl(entry.id) : noteUrl(entry.id),
    tags: (tags ?? []).map((tag) => toTermLink(tag, tagUrl)),
    categories: (categories ?? []).map((category) =>
      toTermLink(category, categoryUrl)
    ),
  }
}

/**
 * Agrupa por año, con los años en orden numérico descendente y los elementos
 * en el orden recibido.
 */
export function groupByYear<T extends { readonly year: string }>(
  items: readonly T[]
): readonly YearGroup<T>[] {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const group = groups.get(item.year)
    if (group) group.push(item)
    else groups.set(item.year, [item])
  }
  return [...groups.entries()]
    .sort(([a], [b]) => Number(b) - Number(a))
    .map(([year, group]) => ({ year, items: group }))
}

/**
 * Nombres distintos de tags (o categorías), en orden de primera aparición, con
 * su slug. Falla si dos nombres distintos producen el mismo slug.
 */
export function collectTerms(
  posts: readonly PostSummary[],
  field: 'tags' | 'categories'
): readonly TermLink[] {
  const terms = new Map<string, TermLink>()
  for (const post of posts) {
    for (const term of post[field]) {
      if (!terms.has(term.name)) terms.set(term.name, term)
    }
  }
  assertNoSlugCollisions(field, terms.keys())
  return [...terms.values()]
}

/** Árbol de la barra lateral: categorías con `Array.sort()` por defecto. */
export function buildCategoryTree(
  posts: readonly PostSummary[]
): readonly CategoryNode[] {
  const names = collectTerms(posts, 'categories')
    .map((term) => term.name)
    .sort()
  return names.map((name) => ({
    category: toTermLink(name, categoryUrl),
    posts: posts.filter((post) =>
      post.categories.some((category) => category.name === name)
    ),
  }))
}

export function postsWithTag(
  posts: readonly PostSummary[],
  tag: string
): readonly PostSummary[] {
  return posts.filter((post) => post.tags.some((t) => t.name === tag))
}

export function postsInCategory(
  posts: readonly PostSummary[],
  category: string
): readonly PostSummary[] {
  return posts.filter((post) =>
    post.categories.some((c) => c.name === category)
  )
}

/** ` artículo encontrado.` / ` artículos encontrados.` (texto de las páginas de tag y categoría). */
export function postsFoundMessage(count: number): string {
  return count === 1 ? ' artículo encontrado.' : ' artículos encontrados.'
}
