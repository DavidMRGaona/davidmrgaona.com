/**
 * Graba una vez las respuestas de fonts.googleapis.com y fonts.gstatic.com en
 * un HAR que luego se reproduce en todas las ejecuciones. Carga la referencia
 * (servida en BASE_URL) con la misma configuración del arnés.
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { BASE_URL, FONTS_HAR } from '../lib/env.ts'
import { BLOCKED_HOSTS, PAGES } from '../lib/matrix.ts'
import { FONTS_URL, contextOptions } from '../lib/setup.ts'

fs.mkdirSync(path.dirname(FONTS_HAR), { recursive: true })
if (fs.existsSync(FONTS_HAR)) fs.rmSync(FONTS_HAR)

const browser = await chromium.launch()
const context = await browser.newContext(contextOptions(1440, 900))
for (const pattern of BLOCKED_HOSTS) await context.route(pattern, (route) => route.abort())
await context.routeFromHAR(FONTS_HAR, { url: FONTS_URL, update: true, updateContent: 'embed', updateMode: 'full' })
const page = await context.newPage()
// una página con código y otra con texto normal cubren todos los rangos usados
for (const id of ['home', 'postcode']) {
  const def = PAGES.find((p) => p.id === id)!
  await page.goto(`${BASE_URL}${def.url}`, { waitUntil: 'load' })
  await page.locator('div.theme').waitFor()
  await page.evaluate(() => document.fonts.ready)
  // las familias del sitio pueden quedar en segundo plano de la pila (-apple-system,
  // Menlo): se fuerza la descarga de los ficheros de fuente para poder reproducirlos en otros sistemas
  await page.evaluate(async () => {
    const sample = 'AaBbÁáÉéÍíÓóÚúÑñÜü¿¡0123456789 ĀāĂăŁłŒœ'
    await Promise.all(
      ['400 16px Inter', '700 16px Inter', '400 16px "DM Mono"'].map((f) => document.fonts.load(f, sample)),
    )
    await document.fonts.ready
  })
  await page.waitForTimeout(1500)
}
await context.close() // escribe el HAR
await browser.close()
const size = fs.statSync(FONTS_HAR).size
console.log(`HAR de fuentes: ${FONTS_HAR} (${size} bytes)`)
