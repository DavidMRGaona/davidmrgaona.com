import { createMarkdownProcessor } from '@astrojs/markdown-remark'
import type { AstroMarkdownOptions } from '@astrojs/markdown-remark'
import rehypeExternalLinks from 'rehype-external-links'

/**
 * Configuración de Markdown compartida por el feed y las pruebas. Debe
 * coincidir con la clave `markdown` de `astro.config.mjs` (que no puede
 * importar este módulo): GFM, sin smartypants, sin resaltado de sintaxis y
 * enlaces externos con `target="_blank" rel="nofollow"`.
 *
 * Única diferencia deliberada: las páginas añaden además `rehypeCode`
 * (resaltado, números de línea, `language-text`) y `rehypeAnchors` (anclas con
 * SVG en las cabeceras); el feed no. Esos añadidos solo sirven con el CSS del
 * sitio (`new-moon.css`), que un lector de feeds no tiene: los números de línea
 * y el SVG quedarían como marcas vacías. El feed lleva `<pre><code
 * class="language-bash">` y `<code>` simples, y las cabeceras con su `id`
 * (el de Astro, que sí coincide con el de las páginas).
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
