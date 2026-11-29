import { siteConfig } from '../config/site.ts'
import type {
  PostItem,
  SeoProps,
  SidebarCategory,
} from '../components/types.ts'
import type { CategoryNode, PostSummary } from './post-model.ts'

/** Elemento de listado (`Posts`/`Post`) a partir de un post o una nota. */
export function toPostItem(post: PostSummary): PostItem {
  return {
    title: post.title,
    href: post.url,
    dateLong: post.dateLong,
    dateShort: post.dateShort,
  }
}

export function toPostItems(posts: readonly PostSummary[]): PostItem[] {
  return posts.map(toPostItem)
}

/** Árbol de categorías de la barra lateral (mismo orden que `CategoryNode`). */
export function toSidebarCategories(
  tree: readonly CategoryNode[]
): SidebarCategory[] {
  return tree.map((node) => ({
    name: node.category.name,
    posts: node.posts.map((post) => ({ title: post.title, href: post.url })),
  }))
}

/** `<título> | David M. Ramos Gaona` (`${título} | ${config.siteTitle}`). */
export function composeTitle(title: string): string {
  return `${title} | ${siteConfig.siteTitle}`
}

/** Portada: solo el título del sitio (`SEO title={config.siteTitle}`). */
export function homeSeo(): SeoProps {
  return { title: siteConfig.siteTitle, path: '/' }
}

/** Páginas con título compuesto y descripción por defecto del sitio. */
export function pageSeo(
  title: string,
  path?: string,
  description?: string
): SeoProps {
  return {
    title: composeTitle(title),
    ...(path === undefined ? {} : { path }),
    ...(description === undefined ? {} : { description }),
  }
}

/** `customDescription` de `blog.jsx:42` (el original la ignoraba). */
export const blogDescription =
  'Tutoriales, artículos técnicos, snippets, materiales de referencia y todos los recursos relacionados con el desarrollo que he escrito.'

/** `customDescription` de `notes.jsx:41` (el original la ignoraba). */
export const notesDescription =
  'Notas, reflexiones y cualquier otra cosa que quiera escribir.'

/** Página de etiqueta: `Etiquetados como: <tag>` con su ruta. */
export function tagSeo(tag: string, path: string): SeoProps {
  return pageSeo(`Etiquetados como: ${tag}`, path)
}

/** Post: título sin sufijo y extracto autogenerado como descripción. */
export function postSeo(post: PostSummary, excerpt: string): SeoProps {
  return { post: { title: post.title, path: post.url, excerpt } }
}
