/**
 * Fase 9: HTML del Markdown de los 10 documentos (7 posts, 2 notas y `me`) del
 * build de Astro (`dist/`) frente al del oráculo de Gatsby
 * (`golden/code-theme/oracle-html/`, campo `html` de `page-data.json`).
 *
 * Tres niveles de comparación por documento:
 *   exacto    texto idéntico byte a byte
 *   espacios  idéntico tras colapsar los espacios en blanco
 *   DOM       idéntico tras reanalizar y reserializar con el navegador (iguala
 *             comillas de atributos y entidades: `data-user=root` frente a
 *             `data-user="root"`, `&quot;` frente a `"`)
 *
 * Uso: tsx scripts/compare-markdown.ts [--dist <dir>] [--oracle <dir>] [--verbose]
 * Sale con código 1 si algún documento difiere a nivel de DOM.
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { QA_ROOT } from '../lib/env.ts'

const argv = process.argv.slice(2)
const opt = (name: string, fallback: string): string => {
  const i = argv.indexOf(name)
  return i >= 0 ? path.resolve(argv[i + 1] ?? fallback) : fallback
}
const dist = opt('--dist', path.join(QA_ROOT, '..', 'dist'))
const oracle = opt('--oracle', path.join(QA_ROOT, 'golden', 'code-theme', 'oracle-html'))
const verbose = argv.includes('--verbose')

const DOCS: Array<{ key: string; page: string; open: string }> = [
  'hello-world',
  'control-de-versiones-con-git-y-github',
  'diseno-de-sistemas-en-la-ingenieria-de-software-un-vistazo-al-futuro',
  'el-arte-de-la-depuracion',
  'introduccion-al-desarrollo-web-frontend-vs-backend',
  'lanzamiento-vs-aterrizaje',
  'liderazgo-dinamica-equipo-desarrollo-influencia-sin-autoridad',
].map((slug) => ({ key: slug, page: `${slug}/index.html`, open: `<div id="/${slug}/" class="container">` }))
DOCS.push(
  { key: 'notes__que-es-un-kernel', page: 'notes/que-es-un-kernel/index.html', open: '<section class="container">' },
  { key: 'notes__aprendizaje-continuo', page: 'notes/aprendizaje-continuo/index.html', open: '<section class="container">' },
  { key: 'me', page: 'me/index.html', open: '<section class="container">' },
)

/** Contenido del contenedor que abre `open`: cuenta aperturas y cierres de la misma etiqueta. */
function inner(html: string, open: string): string {
  const start = html.indexOf(open)
  if (start < 0) return '<<sin contenedor>>'
  const tag = /^<(\w+)/.exec(open)?.[1] ?? 'div'
  const re = new RegExp(`<(/?)${tag}\\b`, 'g')
  re.lastIndex = start + open.length
  let depth = 1
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[1] ? -1 : 1
    if (depth === 0) return html.slice(start + open.length, m.index)
  }
  return '<<contenedor sin cierre>>'
}

const collapse = (s: string): string => s.replace(/\s+/g, ' ').trim()

const firstDiff = (a: string, b: string): string => {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  const show = (s: string) => JSON.stringify(s.slice(Math.max(0, i - 60), i + 100))
  return `en ${i}:\n    oráculo: ${show(a)}\n    astro:   ${show(b)}`
}

const browser = await chromium.launch()
const page = await browser.newPage()
const canon = (html: string): Promise<string> =>
  page.evaluate((source) => {
    const t = document.createElement('template')
    t.innerHTML = source
    return t.innerHTML
  }, html)

let failures = 0
const rows: string[] = []
for (const doc of DOCS) {
  const expected = fs.readFileSync(path.join(oracle, `${doc.key}.html`), 'utf8')
  const actual = inner(fs.readFileSync(path.join(dist, doc.page), 'utf8'), doc.open)
  const exact = expected.trim() === actual.trim()
  const spaces = collapse(expected) === collapse(actual)
  const dom = collapse(await canon(expected)) === collapse(await canon(actual))
  if (!dom) failures++
  rows.push(`${doc.key}: exacto ${exact ? 'sí' : 'NO'} | espacios ${spaces ? 'sí' : 'NO'} | DOM ${dom ? 'sí' : 'NO'}`)
  if (verbose && !spaces) rows.push('  ' + firstDiff(collapse(expected), collapse(actual)))
}
await browser.close()
console.log(rows.join('\n'))
console.log(failures === 0 ? 'RESULTADO: DOM idéntico en los 10 documentos' : `RESULTADO: ${failures} documento(s) con DOM distinto`)
process.exit(failures === 0 ? 0 : 1)
