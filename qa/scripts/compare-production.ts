/**
 * 0.2: capturas rápidas de /, /hello-world/ y /blog/ en producción y en la
 * referencia local, con la misma configuración determinista, y comparación.
 * Si producción no es accesible, termina con código 3 sin comparar nada.
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import { CAPTURE_CSS, markFixedElements } from '../lib/capture.ts'
import { BASE_URL, OUT_DIR, PRODUCTION_URL } from '../lib/env.ts'
import { writeFile, writeJson } from '../lib/io.ts'
import { PAGES } from '../lib/matrix.ts'
import { contextOptions, fixClock, installNetworkRules, seedStorage, waitForHydration } from '../lib/setup.ts'

const ids = ['home', 'blog']
const targets = [
  ...PAGES.filter((p) => ids.includes(p.id)),
  { ...PAGES.find((p) => p.id === 'postcode')!, id: 'hello-world', url: '/hello-world/' },
]

const browser = await chromium.launch()
async function shot(base: string, def: (typeof targets)[number]) {
  const ctx = await browser.newContext(contextOptions(1440, 900))
  await installNetworkRules(ctx)
  await seedStorage(ctx, 'dark', 'none')
  const page = await ctx.newPage()
  await fixClock(page, def.clock)
  await page.goto(new URL(def.url, base).toString(), { waitUntil: 'load', timeout: 30_000 })
  await waitForHydration(page, def)
  // mismo criterio que tests/capture.spec.ts: página completa con los elementos fijos ocultos
  await markFixedElements(page)
  const buf = await page.screenshot({
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
    style: fs.readFileSync(CAPTURE_CSS, 'utf8'),
  })
  await ctx.close()
  return buf
}

const rows = []
try {
  for (const def of targets) {
    const [local, prod] = [await shot(BASE_URL, def), await shot(PRODUCTION_URL, def)]
    writeFile(path.join(OUT_DIR, 'production', `${def.id}__local.png`), local)
    writeFile(path.join(OUT_DIR, 'production', `${def.id}__production.png`), prod)
    const a = PNG.sync.read(local)
    const b = PNG.sync.read(prod)
    const sameSize = a.width === b.width && a.height === b.height
    const diff = sameSize ? pixelmatch(a.data, b.data, undefined, a.width, a.height, { threshold: 0.1 }) : null
    rows.push({ page: def.url, sameSize, diffPixels: diff })
  }
} catch (e) {
  console.error(`producción no accesible: ${(e as Error).message.split('\n')[0]}`)
  await browser.close()
  process.exit(3)
}
await browser.close()
writeJson(path.join(OUT_DIR, 'production', 'comparison.json'), rows)
console.log(JSON.stringify(rows, null, 2))
