import type { Element, ElementContent, Root } from 'hast'
import Prism from 'prismjs'
import loadLanguages from 'prismjs/components/index.js'
import { SKIP, visit } from 'unist-util-visit'

/*
 * Resaltado de código con el mismo HTML que `gatsby-remark-prismjs` 7.16.0
 * (prismjs 1.30.0) con las opciones del sitio original: `classPrefix`
 * `language-`, `inlineCodeMarker` nulo, `showLineNumbers` y
 * `prompt: { user: 'root', host: 'localhost', global: true }`.
 *
 * Bloque (`pre > code`):
 *
 *   <div class="gatsby-highlight" data-language="bash"><pre
 *   style="counter-reset: linenumber NaN" class="language-bash line-numbers"><code
 *   class="language-bash">[prompt][tokens]</code>[números de línea]</pre></div>
 *
 * Código en línea: `<code class="language-text">…</code>`.
 *
 * `counter-reset: linenumber NaN` es el valor que emitía el plugin (un
 * `numberLines` ausente da `undefined - 1`); el navegador lo descarta como
 * declaración inválida y manda la hoja de estilos. Se conserva para que el HTML
 * sea el mismo.
 *
 * No se portan las opciones por bloque (`{1,3-4}`, `numberLines`, `outputLines`,
 * `promptUser`...) ni las directivas de comentario (`highlight-next-line`...):
 * el contenido no las usa.
 */

const CLASS_PREFIX = 'language-'
const PROMPT_USER = 'root'
const PROMPT_HOST = 'localhost'
const SHELL_LANGUAGES: readonly string[] = ['bash', 'shell']

loadLanguages.silent = true

/** Nodo `raw` de hast (lo reanaliza `rehype-raw` más adelante en la cadena de Astro). */
interface RawNode {
  type: 'raw'
  value: string
}

const raw = (value: string): ElementContent => {
  const node: RawNode = { type: 'raw', value }
  return node as unknown as ElementContent
}

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '>': '&gt;',
  '<': '&lt;',
  '"': '&quot;',
  "'": '&#39;',
}

const escapeHtml = (code: string): string =>
  code.replace(/[&><"']/g, (char) => ESCAPES[char] ?? char)

/** HTML de `code` resaltado con Prism; si no hay gramática, el texto escapado. */
export function highlight(code: string, language: string): string {
  if (!Prism.languages[language]) loadLanguages(language)
  const grammar = Prism.languages[language]
  return grammar ? Prism.highlight(code, grammar, language) : escapeHtml(code)
}

const lineCount = (code: string): number =>
  code.length === 0 ? 0 : code.split('\n').length

const spans = (count: number, span: string): string => span.repeat(count)

/** HTML completo de un bloque de código. */
export function renderCodeBlock(
  code: string,
  lang: string | undefined
): string {
  const languageName = lang ? lang.toLowerCase() : 'text'
  const className = `${CLASS_PREFIX}${languageName}`
  const highlighted = highlight(code, languageName)
  const prompt = SHELL_LANGUAGES.includes(languageName)
    ? '<span class="command-line-prompt">' +
      spans(
        lineCount(code),
        `<span data-user=${PROMPT_USER} data-host=${PROMPT_HOST}></span>`
      ) +
      '</span>'
    : ''
  const rows =
    '<span aria-hidden="true" class="line-numbers-rows" style="white-space: normal; width: auto; left: 0;">' +
    spans(lineCount(highlighted), '<span></span>') +
    '</span>'
  return (
    `<div class="gatsby-highlight" data-language="${languageName}">` +
    `<pre style="counter-reset: linenumber NaN" class="${className} line-numbers">` +
    `<code class="${className}">${prompt}${highlighted}</code>${rows}</pre></div>`
  )
}

const textOf = (node: Element | ElementContent): string => {
  if (node.type === 'text') return node.value
  return node.type === 'element' ? node.children.map(textOf).join('') : ''
}

const languageOf = (code: Element): string | undefined => {
  const classes = code.properties['className']
  if (!Array.isArray(classes)) return undefined
  const found = classes.find(
    (name): name is string =>
      typeof name === 'string' && name.startsWith(CLASS_PREFIX)
  )
  return found?.slice(CLASS_PREFIX.length)
}

const isElement = (node: ElementContent, tagName: string): node is Element =>
  node.type === 'element' && node.tagName === tagName

/** Plugin rehype: bloques con Prism y `language-text` en el código en línea. */
export function rehypeCode(): (tree: Root) => void {
  return (tree) => {
    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName === 'pre') {
        const code = node.children.find((child) => isElement(child, 'code'))
        if (code === undefined || !isElement(code, 'code')) return
        if (parent === undefined || index === undefined) return
        // mdast-util-to-hast añade un salto de línea final que el valor de mdast no tiene.
        const value = textOf(code).replace(/\n$/, '')
        parent.children[index] = raw(renderCodeBlock(value, languageOf(code)))
        return [SKIP, index + 1]
      }
      if (node.tagName === 'code') {
        node.properties['className'] = [`${CLASS_PREFIX}text`]
      }
      return undefined
    })
  }
}
