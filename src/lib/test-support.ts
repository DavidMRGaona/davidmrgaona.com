import { readdirSync, readFileSync } from 'node:fs'
import { createMarkdownProcessor } from '@astrojs/markdown-remark'
import type {
  AstroMarkdownOptions,
  RehypePlugins,
} from '@astrojs/markdown-remark'
import { markdownOptions } from './markdown.ts'

/** Documento de `content/` leído sin pasar por Astro (solo para pruebas). */
export interface RawDocument {
  readonly dir: string
  readonly file: string
  readonly slug: string
  readonly date: string
  readonly title: string
  readonly template: string
  readonly tags: readonly string[]
  readonly categories: readonly string[]
  readonly body: string
}

const contentRoot = new URL('../../content/', import.meta.url)

function scalar(frontmatter: string, key: string): string {
  const match = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(frontmatter)
  const raw = (match?.[1] ?? '').trim()
  return raw.replace(/^(["'])(.*)\1$/, '$2')
}

function list(frontmatter: string, key: string): readonly string[] {
  const match = new RegExp(`^${key}:[ \\t]*\\[(.*)\\][ \\t]*$`, 'm').exec(
    frontmatter
  )
  if (!match?.[1]) return []
  return [...match[1].matchAll(/'([^']*)'|"([^"]*)"/g)].map(
    (m) => m[1] ?? m[2] ?? ''
  )
}

/** Lee `content/{posts,notes,pages}/<dir>/index.md` con un parser propio. */
export function readContentDocuments(): readonly RawDocument[] {
  const documents: RawDocument[] = []
  for (const collection of ['posts', 'notes', 'pages']) {
    const base = new URL(`${collection}/`, contentRoot)
    const dirs = readdirSync(base, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
    for (const dir of dirs) {
      const file = new URL(`${dir}/index.md`, base)
      const text = readFileSync(file, 'utf8')
      const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text)
      if (!match) throw new Error(`Sin frontmatter: ${file.pathname}`)
      const frontmatter = match[1] ?? ''
      documents.push({
        dir: `${collection}/${dir}`,
        file: file.pathname,
        slug: scalar(frontmatter, 'slug'),
        date: scalar(frontmatter, 'date'),
        title: scalar(frontmatter, 'title'),
        template: scalar(frontmatter, 'template'),
        tags: list(frontmatter, 'tags'),
        categories: list(frontmatter, 'categories'),
        body: match[2] ?? '',
      })
    }
  }
  return documents
}

/**
 * HTML de un Markdown con la configuración del feed más los plugins rehype
 * indicados (los que las páginas añaden en `astro.config.mjs`).
 */
export async function renderWithPlugins(
  body: string,
  plugins: readonly unknown[]
): Promise<string> {
  // `rehypePlugins` de las opciones planas está marcado como obsoleto en los
  // tipos de Astro: se lee sin tipar.
  const flat: Readonly<Record<string, unknown>> = { ...markdownOptions }
  const base = flat['rehypePlugins'] as readonly unknown[]
  const options: AstroMarkdownOptions = {
    ...markdownOptions,
    rehypePlugins: [...base, ...plugins] as RehypePlugins,
  }
  const processor = await createMarkdownProcessor(options)
  return (await processor.render(body)).code
}
