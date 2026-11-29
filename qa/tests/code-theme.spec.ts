import fs from 'node:fs'
import path from 'node:path'
import type { Locator, Page } from '@playwright/test'
import { CAPTURE_CSS, markFixedElements, unmarkFixedElements } from '../lib/capture.ts'
import { QA_ROOT, TARGET } from '../lib/env.ts'
import { test } from '../lib/fixtures.ts'
import { writeFile } from '../lib/io.ts'
import { THEMES, pageById, type PageDef, type Theme } from '../lib/matrix.ts'

/**
 * Fase 9: capturas del tema de código y de las anclas, para el oráculo de
 * Gatsby (TARGET=gatsby, BASE_URL=http://localhost:9300) y para Astro.
 *
 *   CT_OUT          directorio de salida (por defecto golden/code-theme/<TARGET>)
 *   CT_PLUGIN_CSS   =1: inyecta (solo en la prueba) el CSS que el plugin
 *                   gatsby-remark-autolink-headers añadía al <head> de Gatsby
 *                   (golden/code-theme/autolink-headers.css). El sitio Astro no
 *                   lo emite; sirve para medir qué diferencia queda sin él.
 *
 * Por página, tema y ancho: `pages/` (viewport y página completa con los
 * elementos fijos ocultos) y `article/` (solo `article div.container`, la zona
 * del contenido). Solo en el post con código: `elements/` con cada bloque
 * `.gatsby-highlight`, las cabeceras h2/h3 con su ancla (en reposo y con el
 * ratón encima) y el primer párrafo con código en línea.
 */
const OUT = process.env.CT_OUT
  ? path.resolve(process.cwd(), process.env.CT_OUT)
  : path.join(QA_ROOT, 'golden', 'code-theme', TARGET)
const PLUGIN_CSS = process.env.CT_PLUGIN_CSS === '1'
/** CT_BEFORE=1: sitio sin tema de código (no hay `.gatsby-highlight`): los bloques son los `pre`. */
const BLOCKS = process.env.CT_BEFORE === '1' ? 'article > div.container pre' : 'article .gatsby-highlight'
const WIDTHS = [375, 1001, 1440]
const PAGES: PageDef[] = [pageById('postcode'), pageById('postlong')]

/** Margen (px) alrededor de la caja de una cabecera o párrafo: deja ver el ancla, que cuelga a la izquierda. */
const PAD = { left: 48, right: 8, top: 6, bottom: 6 }

async function clipOf(page: Page, target: Locator, name: string): Promise<void> {
  await target.scrollIntoViewIfNeeded()
  const box = await target.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height }
  })
  const x = Math.max(0, Math.floor(box.x - PAD.left))
  const y = Math.max(0, Math.floor(box.y - PAD.top))
  const width = Math.ceil(box.x + box.width + PAD.right) - x
  const height = Math.ceil(box.y + box.height + PAD.bottom) - y
  await page.screenshot({ path: name, fullPage: true, clip: { x, y, width, height } })
}

for (const def of PAGES) {
  for (const theme of THEMES) {
    for (const width of WIDTHS) {
      const tag = `${def.id}-${theme}-${width}`
      test(tag, async ({ openPage }) => {
        const page = await openPage(def, { theme: theme as Theme, width })
        if (PLUGIN_CSS) {
          await page.addStyleTag({ content: fs.readFileSync(path.join(QA_ROOT, 'golden', 'code-theme', 'autolink-headers.css'), 'utf8') })
        }
        await page.evaluate(() => window.scrollTo(0, 0))
        writeFile(path.join(OUT, 'pages', `${tag}-viewport.png`), await page.screenshot({ fullPage: false }))

        await markFixedElements(page)
        // page.screenshot no admite stylePath: la hoja que oculta lo fijo se añade a la página
        await page.addStyleTag({ path: CAPTURE_CSS })
        try {
          writeFile(
            path.join(OUT, 'pages', `${tag}-full.png`),
            await page.screenshot({ fullPage: true }),
          )
          const article = page.locator('article > div.container').first()
          await article.scrollIntoViewIfNeeded()
          writeFile(path.join(OUT, 'article', `${tag}.png`), await article.screenshot({}))

          if (def.id !== 'postcode') return
          const dir = path.join(OUT, 'elements')

          const blocks = page.locator(BLOCKS)
          const count = await blocks.count()
          writeFile(path.join(dir, `${tag}-blockcount-${count}.txt`), `${count}\n`)
          for (let i = 0; i < count; i++) {
            await blocks.nth(i).screenshot({ path: path.join(dir, `${tag}-block${i}.png`) })
          }

          for (const [label, selector] of [
            ['h2', 'article div.container h2'],
            ['h3', 'article div.container h3'],
          ] as const) {
            const heading = page.locator(selector).first()
            await page.mouse.move(0, 0)
            await clipOf(page, heading, path.join(dir, `${tag}-${label}-rest.png`))
            await heading.hover()
            await page.waitForTimeout(150)
            await clipOf(page, heading, path.join(dir, `${tag}-${label}-hover.png`))
            await page.mouse.move(0, 0)
          }

          const inline = page.locator('article div.container :is(p, li):has(> code)').first()
          await clipOf(page, inline, path.join(dir, `${tag}-inline.png`))
        } finally {
          await unmarkFixedElements(page)
        }
      })
    }
  }
}
