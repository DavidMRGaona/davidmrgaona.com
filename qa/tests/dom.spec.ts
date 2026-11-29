import path from 'node:path'
import { test } from '../lib/fixtures.ts'
import { OUT_DIR } from '../lib/env.ts'
import { writeFile, writeJson } from '../lib/io.ts'
import { COMPUTED_SELECTORS, PAGES, THEMES } from '../lib/matrix.ts'

/**
 * Por cada página y tema, tras hidratar:
 *  - dom/{pagina}__{tema}.html        outerHTML de div.theme
 *  - dom/{pagina}__{tema}.head.html   documentElement.outerHTML (cabecera)
 *  - computed/{pagina}__{tema}.json   getComputedStyle completo de los selectores clave
 *  - favicon/{pagina}__{tema}.json    enlaces de icono presentes (tarea 0.8)
 */
for (const def of PAGES) {
  for (const theme of THEMES) {
    test(`${def.id}__${theme}`, async ({ openPage }) => {
      const page = await openPage(def, { theme })
      const base = `${def.id}__${theme}`

      const dom = await page.evaluate(() => ({
        theme: document.querySelector('div.theme')!.outerHTML,
        root: document.documentElement.outerHTML,
      }))
      writeFile(path.join(OUT_DIR, 'dom', `${base}.html`), dom.theme + '\n')
      writeFile(path.join(OUT_DIR, 'dom', `${base}.head.html`), dom.root + '\n')

      const computed = await page.evaluate((selectors) => {
        const out: Record<string, Record<string, string> | null> = {}
        for (const sel of selectors) {
          const el = document.querySelector(sel)
          if (!el) {
            out[sel] = null
            continue
          }
          const cs = getComputedStyle(el)
          const props: Record<string, string> = {}
          for (let i = 0; i < cs.length; i++) props[cs[i]] = cs.getPropertyValue(cs[i])
          out[sel] = Object.fromEntries(Object.entries(props).sort(([a], [b]) => a.localeCompare(b)))
        }
        return out
      }, COMPUTED_SELECTORS)
      writeJson(path.join(OUT_DIR, 'computed', `${base}.json`), computed)

      const favicon = await page.evaluate(() => {
        const attrs = (l: Element) => ({
          rel: l.getAttribute('rel'),
          href: l.getAttribute('href'),
          type: l.getAttribute('type'),
          sizes: l.getAttribute('sizes'),
        })
        const first = document.querySelector('link[rel~=icon]')
        return {
          effective: first ? attrs(first) : null,
          all: Array.from(document.querySelectorAll('link[rel*=icon]')).map(attrs),
        }
      })
      writeJson(path.join(OUT_DIR, 'favicon', `${base}.json`), favicon)
    })
  }
}
