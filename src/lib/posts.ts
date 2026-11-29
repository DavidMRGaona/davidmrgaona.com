import { getCollection } from 'astro:content'
import type { CollectionEntry } from 'astro:content'
import { getExcerpt } from './excerpt.ts'
import {
  buildCategoryTree,
  collectTerms,
  groupByYear,
  postsInCategory,
  postsWithTag,
  sortEntries,
  toSummary,
} from './post-model.ts'
import type {
  CategoryNode,
  PostSummary,
  TermLink,
  YearGroup,
} from './post-model.ts'

export type PostEntry = CollectionEntry<'posts'>
export type NoteEntry = CollectionEntry<'notes'>
export type PageEntry = CollectionEntry<'pages'>

/** Post con su entrada (para `render(entry)`) y su extracto. */
export interface PostDetail {
  readonly post: PostSummary
  /** Extracto de texto plano (140 caracteres, termina en `…`). */
  readonly excerpt: string
  readonly entry: PostEntry
}

export interface NoteDetail {
  readonly note: PostSummary
  readonly entry: NoteEntry
}

/** Página suelta (`/me/`): datos de cabecera y entrada. */
export interface PageDetail {
  readonly id: string
  readonly title: string
  readonly description: string | undefined
  readonly entry: PageEntry
}

/** Datos de una página de tag o de categoría. */
export interface TermPage {
  readonly term: TermLink
  readonly posts: readonly PostSummary[]
  /** Número de posts (`span.count`). */
  readonly count: number
}

async function loadPostEntries(): Promise<readonly PostEntry[]> {
  return sortEntries(await getCollection('posts'))
}

async function loadNoteEntries(): Promise<readonly NoteEntry[]> {
  return sortEntries(await getCollection('notes'))
}

/** Posts por fecha descendente (desempate por `id`), con extracto y entrada. */
export async function getPostDetails(): Promise<readonly PostDetail[]> {
  return (await loadPostEntries()).map((entry) => ({
    post: toSummary(entry, 'post'),
    excerpt: getExcerpt(entry.body ?? ''),
    entry,
  }))
}

/** Posts por fecha descendente. */
export async function getPosts(): Promise<readonly PostSummary[]> {
  return (await loadPostEntries()).map((entry) => toSummary(entry, 'post'))
}

/** Los `count` posts más recientes (5 en la portada). */
export async function getLatestPosts(
  count: number
): Promise<readonly PostSummary[]> {
  return (await getPosts()).slice(0, count)
}

/** Posts agrupados por año (años descendentes), para `/blog/`. */
export async function getPostsByYear(): Promise<
  readonly YearGroup<PostSummary>[]
> {
  return groupByYear(await getPosts())
}

/** Notas por fecha descendente. */
export async function getNotes(): Promise<readonly PostSummary[]> {
  return (await loadNoteEntries()).map((entry) => toSummary(entry, 'note'))
}

/** Notas agrupadas por año (años descendentes), para `/notes/`. */
export async function getNotesByYear(): Promise<
  readonly YearGroup<PostSummary>[]
> {
  return groupByYear(await getNotes())
}

export async function getNoteDetails(): Promise<readonly NoteDetail[]> {
  return (await loadNoteEntries()).map((entry) => ({
    note: toSummary(entry, 'note'),
    entry,
  }))
}

/** Página de la colección `pages` por `id` (p. ej. `me`). */
export async function getPage(id: string): Promise<PageDetail> {
  const entry = (await getCollection('pages')).find((page) => page.id === id)
  if (!entry) throw new Error(`No existe la página "${id}" en content/pages`)
  return {
    id: entry.id,
    title: entry.data.title,
    description: entry.data.description,
    entry,
  }
}

/** Todos los tags (orden de primera aparición); falla si dos colisionan. */
export async function getTags(): Promise<readonly TermLink[]> {
  return collectTerms(await getPosts(), 'tags')
}

/** Todas las categorías (orden de primera aparición); falla si colisionan. */
export async function getCategories(): Promise<readonly TermLink[]> {
  return collectTerms(await getPosts(), 'categories')
}

export async function getTagPages(): Promise<readonly TermPage[]> {
  const posts = await getPosts()
  return collectTerms(posts, 'tags').map((term) => {
    const tagged = postsWithTag(posts, term.name)
    return { term, posts: tagged, count: tagged.length }
  })
}

export async function getCategoryPages(): Promise<readonly TermPage[]> {
  const posts = await getPosts()
  return collectTerms(posts, 'categories').map((term) => {
    const inCategory = postsInCategory(posts, term.name)
    return { term, posts: inCategory, count: inCategory.length }
  })
}

/**
 * Árbol de la barra lateral: categorías en orden `Array.sort()` por defecto,
 * cada una con sus posts por fecha descendente.
 */
export async function getCategoryTree(): Promise<readonly CategoryNode[]> {
  return buildCategoryTree(await getPosts())
}
