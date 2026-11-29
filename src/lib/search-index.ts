import type { PostSummary } from './post-model.ts'

/** Documento del índice de búsqueda (`/search-index.json`). */
export interface SearchEntry {
  /** Slug del post (`entry.id`); la ruta es `/<slug>/`. */
  readonly slug: string
  readonly title: string
  /** Nombres de los tags, tal como se escriben en el frontmatter. */
  readonly tags: readonly string[]
  /** Fecha larga `May 02, 2023`. */
  readonly date: string
}

/** Índice de los posts (no de las notas), en el orden recibido. */
export function buildSearchIndex(posts: readonly PostSummary[]): SearchEntry[] {
  return posts
    .filter((post) => post.kind === 'post')
    .map((post) => ({
      slug: post.id,
      title: post.title,
      tags: post.tags.map((tag) => tag.name),
      date: post.dateLong,
    }))
}
