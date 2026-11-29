import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const base = {
  title: z.string(),
  date: z.coerce.date(),
  description: z.string().optional(),
  // Admitido por compatibilidad con el frontmatter existente; no se usa.
  excerpt: z.string().optional(),
  // `thumbnail` ya no forma parte del esquema: sus rutas (`../thumbnails/...`)
  // no existen en el repositorio de contenido. Los documentos que aún lo
  // declaran no fallan, porque el esquema descarta las claves desconocidas.
}

const loader = (dir: string) =>
  glob({ pattern: '**/index.md', base: `./content/${dir}` })

export const collections = {
  posts: defineCollection({
    loader: loader('posts'),
    schema: z.object({
      ...base,
      template: z.literal('post'),
      tags: z.array(z.string()).optional(),
      categories: z.array(z.string()).optional(),
    }),
  }),
  notes: defineCollection({
    loader: loader('notes'),
    schema: z.object({ ...base, template: z.literal('note') }),
  }),
  pages: defineCollection({
    loader: loader('pages'),
    schema: z.object({ ...base, template: z.literal('page') }),
  }),
}
