import { createMarkdownProcessor } from '@astrojs/markdown-remark'
import type { AstroMarkdownOptions } from '@astrojs/markdown-remark'
import rehypeExternalLinks from 'rehype-external-links'

/**
 * Configuración de Markdown compartida por el feed y las pruebas. Debe
 * coincidir con la clave `markdown` de `astro.config.mjs` (que no puede
 * importar este módulo): GFM, sin smartypants, sin resaltado de sintaxis y
 * enlaces externos con `target="_blank" rel="nofollow"`.
 *
 * Nota: `createMarkdownProcessor` toma las opciones planas
 * (`gfm`, `smartypants`, `syntaxHighlight`, `rehypePlugins`...), no el
 * `processor: unified(...)` de la configuración de Astro.
 */
export const markdownOptions: AstroMarkdownOptions = {
  gfm: true,
  smartypants: false,
  syntaxHighlight: false,
  rehypePlugins: [
    // `target` va en `properties` para que salga antes que `rel`, como en
    // Gatsby (`<a href target rel>`).
    [
      rehypeExternalLinks,
      { rel: ['nofollow'], properties: { target: '_blank' } },
    ],
  ],
}

type Renderer = Awaited<ReturnType<typeof createMarkdownProcessor>>

let renderer: Promise<Renderer> | undefined

/** HTML de un documento Markdown con la misma configuración que las páginas. */
export async function renderHtml(body: string): Promise<string> {
  renderer ??= createMarkdownProcessor(markdownOptions)
  const { code } = await (await renderer).render(body)
  return code
}
