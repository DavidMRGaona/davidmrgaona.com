import fs from 'node:fs'
import path from 'node:path'
import { parseFrontmatter } from '@astrojs/markdown-remark'
import {
  postsInCategory,
  postsWithTag,
  sortEntries,
  toSummary,
} from './post-model.ts'
import type { EntryLike, PostSummary } from './post-model.ts'

/** Entrada de contenido con solo lo que necesita el cálculo de `lastmod`. */
export interface ContentEntry extends EntryLike {
  readonly id: string
}

/** Fecha más reciente de un conjunto de entradas; `undefined` si no hay. */
function latest(dates: readonly Date[]): Date | undefined {
  return dates.reduce<Date | undefined>(
    (max, date) => (max === undefined || date > max ? date : max),
    undefined
  )
}

/**
 * `lastmod` de cada ruta del sitio, a partir de la fecha del frontmatter:
 * posts, notas y página suelta, la suya; la home y `/blog/`, la del post más
 * reciente; `/notes/`, la de la nota más reciente; tags y categorías, la de su
 * post más reciente. Sin fecha propia (`/projects/`) no hay entrada.
 * Depende solo del contenido: el mismo contenido da siempre el mismo mapa.
 */
export function buildLastmod(
  postEntries: readonly ContentEntry[],
  noteEntries: readonly ContentEntry[],
  pageEntries: readonly ContentEntry[]
): Map<string, Date> {
  const posts = sortEntries(postEntries).map((e) => toSummary(e, 'post'))
  const notes = sortEntries(noteEntries).map((e) => toSummary(e, 'note'))
  const map = new Map<string, Date>()
  const set = (url: string, items: readonly PostSummary[]) => {
    const date = latest(items.map((item) => item.date))
    if (date !== undefined) map.set(url, date)
  }

  for (const item of [...posts, ...notes]) map.set(item.url, item.date)
  for (const entry of pageEntries) map.set(`/${entry.id}/`, entry.data.date)
  set('/', posts)
  set('/blog/', posts)
  set('/notes/', notes)
  for (const post of posts) {
    for (const tag of post.tags) set(tag.url, postsWithTag(posts, tag.name))
    for (const category of post.categories) {
      set(category.url, postsInCategory(posts, category.name))
    }
  }
  return map
}

function readEntries(contentDir: string, dir: string): ContentEntry[] {
  const base = path.join(contentDir, dir)
  return fs
    .readdirSync(base, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry): ContentEntry => {
      const file = path.join(base, entry.name, 'index.md')
      const { frontmatter } = parseFrontmatter(fs.readFileSync(file, 'utf8'))
      const date = new Date(String(frontmatter['date']))
      if (Number.isNaN(date.getTime())) {
        throw new Error(`Fecha no válida en ${file}`)
      }
      const strings = (value: unknown): string[] | undefined =>
        Array.isArray(value) ? value.map(String) : undefined
      return {
        id: String(frontmatter['slug']),
        data: {
          title: String(frontmatter['title']),
          date,
          tags: strings(frontmatter['tags']),
          categories: strings(frontmatter['categories']),
        },
      }
    })
}

/** Lee `content/` (mismo glob que `content.config.ts`) y calcula `lastmod`. */
export function loadLastmod(contentDir: string): Map<string, Date> {
  return buildLastmod(
    readEntries(contentDir, 'posts'),
    readEntries(contentDir, 'notes'),
    readEntries(contentDir, 'pages')
  )
}
