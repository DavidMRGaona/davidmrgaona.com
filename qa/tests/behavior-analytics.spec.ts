import { test, expect } from '@playwright/test'
import { BASE_URL } from '../lib/env.ts'
import { DEFAULT_WIDTH, VIEWPORT_HEIGHT, pageById } from '../lib/matrix.ts'
import { contextOptions, installNetworkRules } from '../lib/setup.ts'

/**
 * Analítica sin cookies: el script de Umami está en el `<head>` con sus
 * atributos, el sitio funciona igual con su host bloqueado y no se crean
 * cookies ni entradas de localStorage propias de la analítica. Se ejecuta
 * contra `npm run preview` (build de producción). No compara píxeles.
 */

const STATS_HOST = 'stats.davidmrgaona.com'
const SCRIPT_URL = `https://${STATS_HOST}/script.js`
const PAGES = ['home', 'blog', 'postcode', 'notfound'].map(pageById)

for (const def of PAGES) {
  test(`analítica en ${def.id}: un script en <head>, sin cookies ni errores`, async ({ browser }) => {
    const context = await browser.newContext(contextOptions(DEFAULT_WIDTH, VIEWPORT_HEIGHT))
    await installNetworkRules(context)
    const page = await context.newPage()

    const errors: string[] = []
    const blocked: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      // los fallos de red de los terceros bloqueados a propósito no cuentan
      if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errors.push(m.text())
    })
    page.on('requestfailed', (r) => {
      if (new URL(r.url()).hostname === STATS_HOST) blocked.push(r.url())
    })

    await page.goto(new URL(def.url, BASE_URL).toString(), { waitUntil: 'load' })
    await page.locator('div.theme').waitFor()

    const scripts = await page.evaluate((id) => {
      const all = Array.from(document.querySelectorAll(`script[data-website-id="${id}"]`))
      return all.map((s) => ({
        inHead: s.parentElement === document.head,
        defer: s.hasAttribute('defer'),
        src: s.getAttribute('src'),
        domains: s.getAttribute('data-domains'),
        doNotTrack: s.getAttribute('data-do-not-track'),
        excludeSearch: s.getAttribute('data-exclude-search'),
      }))
    }, '135d21cb-cb50-4abb-9123-8338186319c8')
    expect(scripts).toEqual([
      {
        inHead: true,
        defer: true,
        src: SCRIPT_URL,
        domains: 'davidmrgaona.com',
        doNotTrack: 'true',
        excludeSearch: 'true',
      },
    ])
    expect(await page.locator(`body script[src*="${STATS_HOST}"]`).count()).toBe(0)

    // con el host bloqueado el script no se carga y el sitio funciona igual
    expect(blocked).toEqual([SCRIPT_URL])
    expect(await page.evaluate(() => 'umami' in window)).toBe(false)
    expect(errors).toEqual([])

    // sin cookies y sin localStorage de la analítica
    expect(await context.cookies()).toEqual([])
    const keys = await page.evaluate(() => Object.keys(localStorage).sort())
    expect(keys.filter((k) => /umami/i.test(k))).toEqual([])
    expect(keys.every((k) => ['theme', 'primary'].includes(k))).toBe(true)

    await context.close()
  })
}
