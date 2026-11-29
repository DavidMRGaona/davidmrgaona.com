import GithubSlugger from 'github-slugger'
import type { Element, ElementContent, Root } from 'hast'
import { visit } from 'unist-util-visit'

/*
 * Anclas en las cabeceras con el mismo HTML que `gatsby-remark-autolink-headers`
 * 6.16.0 con sus opciones por defecto (icono antes del texto):
 *
 *   <h2 id="x" style="position:relative;"><a href="#x" aria-label="x permalink"
 *   class="anchor before"><svg …>…</svg></a>Texto</h2>
 *
 * El `id` sale del texto de la cabecera con `github-slugger`, igual que en
 * Gatsby y en Astro; el `aria-label` es el id con espacios en lugar de guiones.
 * Va antes que el plugin de ids de Astro, que respeta los ids ya presentes.
 *
 * El CSS que acompañaba a ese plugin en Gatsby (posición absoluta del ancla y
 * visibilidad solo al pasar el ratón) no está en `src/styles`: lo inyectaba el
 * propio plugin en el `<head>`.
 */

const ICON =
  '<svg aria-hidden="true" focusable="false" height="16" version="1.1" viewBox="0 0 16 16" width="16"><path fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path></svg>'

const HEADING = /^h[1-6]$/

/** Nodo `raw` de hast (lo reanaliza `rehype-raw` más adelante en la cadena de Astro). */
interface RawNode {
  type: 'raw'
  value: string
}

const icon = (): ElementContent => {
  const node: RawNode = { type: 'raw', value: ICON }
  return node as unknown as ElementContent
}

const textOf = (node: Element | ElementContent): string => {
  if (node.type === 'text') return node.value
  return node.type === 'element' ? node.children.map(textOf).join('') : ''
}

/** Plugin rehype: `id`, `style` y ancla en cada cabecera h1 a h6. */
export function rehypeAnchors(): (tree: Root) => void {
  return (tree) => {
    const slugger = new GithubSlugger()
    visit(tree, 'element', (node) => {
      if (!HEADING.test(node.tagName)) return
      const id = slugger.slug(textOf(node))
      node.properties['id'] = id
      node.properties['style'] = 'position:relative;'
      node.children.unshift({
        type: 'element',
        tagName: 'a',
        properties: {
          href: `#${encodeURI(id)}`,
          ariaLabel: `${id.split('-').join(' ')} permalink`,
          className: ['anchor', 'before'],
        },
        children: [icon()],
      })
    })
  }
}
