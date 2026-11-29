import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import { visit } from 'unist-util-visit'

/*
 * `prune` es una copia de `prune.js` de underscore.string 3.3.6
 * (https://github.com/esamattis/underscore.string), con licencia MIT:
 *
 * Copyright (c) 2011 Esa-Matti Suuronen esa-matti@suuronen.org
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to
 * deal in the Software without restriction, including without limitation the
 * rights to use, copy, modify, merge, publish, distribute, sublicense, and/or
 * sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
 * FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
 * IN THE SOFTWARE.
 */

/**
 * Recorta `value` a `length` caracteres sin dejar nunca una palabra cortada y
 * añade `suffix` (por defecto `...`).
 */
export function prune(
  value: string,
  length: number,
  suffix: string = '...'
): string {
  const limit = Math.trunc(length)
  if (value.length <= limit) return value

  const mark = (char: string): string =>
    char.toUpperCase() !== char.toLowerCase() ? 'A' : ' '
  let template = value.slice(0, limit + 1).replace(/.(?=\W*\w*$)/g, mark)

  if (/\w\w/.test(template.slice(template.length - 2))) {
    template = template.replace(/\s*\S+$/, '')
  } else {
    template = template.slice(0, template.length - 1).trimEnd()
  }

  return (template + suffix).length > value.length
    ? value
    : value.slice(0, template.length) + suffix
}

const SPACE_NODE_TYPES: ReadonlySet<string> = new Set([
  'paragraph',
  'heading',
  'tableCell',
  'break',
])

/** Longitud de poda por defecto de `gatsby-transformer-remark`. */
export const EXCERPT_LENGTH = 140

const parser = unified().use(remarkParse).use(remarkGfm)

/**
 * Extracto de texto plano de un documento Markdown: replica `getExcerptPlain`
 * de `gatsby-transformer-remark` (texto, código en línea y `alt` de imágenes
 * en orden de documento; un espacio tras párrafos, cabeceras, celdas y saltos)
 * y poda a 140 caracteres con `…`.
 */
export function getExcerpt(
  markdown: string,
  length: number = EXCERPT_LENGTH
): string {
  const tree = parser.parse(markdown)
  const parts: string[] = []

  visit(tree, (node) => {
    if (node.type === 'text' || node.type === 'inlineCode') {
      parts.push(node.value)
    } else if (node.type === 'image') {
      parts.push(node.alt ?? '')
    } else if (SPACE_NODE_TYPES.has(node.type)) {
      parts.push(' ')
    }
  })

  return prune(parts.join('').trim(), length, '…')
}
