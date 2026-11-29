/**
 * Fase 9: imágenes "antes / después" para el propietario, en
 * golden/code-theme/review/. Tres columnas por imagen:
 *   antes    el sitio publicado hoy (golden/code-theme/before)
 *   después  el build actual de Astro (golden/code-theme/astro)
 *   + CSS    el build con el CSS que el plugin de anclas inyectaba en Gatsby
 *            (golden/code-theme/astro-plugincss); es lo que muestra el oráculo
 * Antes de ejecutarlo hay que generar las tres carpetas con tests/code-theme.spec.ts.
 * Uso: tsx scripts/build-review.ts
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { QA_ROOT } from '../lib/env.ts'
import { writeFile } from '../lib/io.ts'

const root = path.join(QA_ROOT, 'golden', 'code-theme')
const out = path.join(root, 'review')
const COLUMNS = [
  ['before', 'Antes (publicado hoy)'],
  ['astro', 'Después (build actual)'],
  ['astro-plugincss', 'Después + CSS del plugin de anclas'],
] as const

interface Item {
  name: string
  file: string
  /** Factor de escala de cada captura (las páginas completas se reducen). */
  scale?: number
}

const items: Item[] = []
for (const theme of ['dark', 'light']) {
  items.push(
    { name: `a-bloque0-${theme}-1440`, file: `elements/postcode-${theme}-1440-block0.png` },
    { name: `a-bloque1-${theme}-1440`, file: `elements/postcode-${theme}-1440-block1.png` },
    { name: `a-bloque0-${theme}-375`, file: `elements/postcode-${theme}-375-block0.png` },
    { name: `b-cabecera-h2-reposo-${theme}-1440`, file: `elements/postcode-${theme}-1440-h2-rest.png` },
    { name: `b-cabecera-h2-hover-${theme}-1440`, file: `elements/postcode-${theme}-1440-h2-hover.png` },
    { name: `b-cabecera-h3-reposo-${theme}-1440`, file: `elements/postcode-${theme}-1440-h3-rest.png` },
    { name: `b-cabecera-h3-hover-${theme}-1440`, file: `elements/postcode-${theme}-1440-h3-hover.png` },
    { name: `b-cabecera-h2-hover-${theme}-375`, file: `elements/postcode-${theme}-375-h2-hover.png` },
    { name: `c-codigo-en-linea-${theme}-1440`, file: `elements/postcode-${theme}-1440-inline.png` },
    { name: `d-post-completo-${theme}-1440`, file: `pages/postcode-${theme}-1440-full.png`, scale: 0.5 },
    { name: `d-post-completo-${theme}-375`, file: `pages/postcode-${theme}-375-full.png` },
  )
}

const dataUri = (file: string): string => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`

const browser = await chromium.launch()
for (const item of items) {
  const scale = item.scale ?? 1
  const cols = COLUMNS.map(([dir, label]) => {
    const src = path.join(root, dir, item.file)
    return `<figure><figcaption>${label}</figcaption><img style="zoom:${scale}" src="${dataUri(src)}"></figure>`
  }).join('')
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } })
  await page.setContent(
    `<body style="margin:0;padding:12px;background:#777;font:14px sans-serif;display:flex;gap:12px;align-items:flex-start;width:max-content">` +
      `<style>figure{margin:0}figcaption{color:#fff;font-weight:700;padding:0 0 6px}img{display:block;outline:1px solid #f0f}</style>${cols}</body>`,
  )
  writeFile(path.join(out, `${item.name}.png`), await page.screenshot({ fullPage: true }))
  await page.close()
}
await browser.close()
console.log(`${items.length} imágenes en ${out}`)
