import path from 'node:path'
import { request, type Page } from '@playwright/test'
import { test } from '../lib/fixtures.ts'
import { BASE_URL, OUT_DIR, PRODUCTION_URL } from '../lib/env.ts'
import { writeJson } from '../lib/io.ts'
import { PAGES, REDIRECT_PROBE_PATHS, SEARCH_QUERIES, pageById } from '../lib/matrix.ts'

/**
 * Comportamientos (0.6). Escribe OUT_DIR/behavior.json con:
 *  a) orden de resultados de cada consulta (escribiendo en el buscador y cargando ?search=)
 *  b) URL que deja navigate('') al borrar el texto
 *  c) estado de localStorage / estilos tras cada interacción
 *  d) estado HTTP y Location de las URLs sondeadas (servidor local y producción)
 */
const result: Record<string, unknown> = {}

const searchState = (page: Page) =>
  page.evaluate(() => ({
    url: location.pathname + location.search,
    inputValue: (document.querySelector('#search') as HTMLInputElement | null)?.value ?? null,
    titles: Array.from(document.querySelectorAll('section a.post h3')).map((h) => h.textContent),
    yearHeadings: Array.from(document.querySelectorAll('section h2, section h3.year, section .year')).map(
      (h) => h.textContent,
    ),
    noResults: !!Array.from(document.querySelectorAll('section p')).find((p) =>
      (p.textContent ?? '').includes('nada coincide'),
    ),
  }))

const storageState = (page: Page) =>
  page.evaluate(() => ({
    localStorage: Object.fromEntries(Object.entries(localStorage)),
    themeClass: document.querySelector('div.theme')?.className ?? null,
    bodyBackground: document.body.style.backgroundColor,
    primaryVar: document.documentElement.style.getPropertyValue('--primary'),
    colorsLabel: document.querySelector('button.colors > span')?.textContent ?? null,
    switcherLabel: document.querySelector('.theme-switcher span')?.textContent ?? null,
  }))

test.describe.configure({ mode: 'serial' })

test('a) búsqueda: orden de resultados', async ({ openPage }) => {
  const blog = pageById('blog')
  const out: Record<string, unknown> = {}
  for (const q of SEARCH_QUERIES) {
    const key = JSON.stringify(q)
    const entry: Record<string, unknown> = {}

    // escribiendo en el input (camino real del usuario)
    const page = await openPage(blog, { theme: 'dark' })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.locator('#search').fill(q)
    await page.waitForTimeout(300)
    entry.typed = { ...(await searchState(page)), pageErrors: errors }

    // cargando la URL con ?search= (con encodeURIComponent)
    const page2 = await openPage({ ...blog, url: `/blog/?search=${encodeURIComponent(q)}`, hydration: 'generic' }, { theme: 'dark' })
    await page2.waitForTimeout(300)
    entry.loaded = await searchState(page2)
    out[key] = entry
  }
  result.search = out
})

test('b) navigate("") al borrar el texto', async ({ openPage }) => {
  const page = await openPage(pageById('blog'), { theme: 'dark' })
  const input = page.locator('#search')
  const steps: Array<Record<string, unknown>> = []
  steps.push({ step: 'inicial', ...(await searchState(page)) })
  await input.fill('lid')
  await page.waitForTimeout(300)
  steps.push({ step: 'escrito "lid"', ...(await searchState(page)) })
  await input.fill('')
  await page.waitForTimeout(300)
  steps.push({ step: 'borrado', ...(await searchState(page)) })
  const historyLength = await page.evaluate(() => window.history.length)
  result.clearSearch = { steps, historyLength }
})

test('c) estado de localStorage tras cada interacción', async ({ openPage }) => {
  const page = await openPage(pageById('home'), { theme: null })
  const steps: Array<Record<string, unknown>> = []
  steps.push({ step: 'carga sin estado guardado', ...(await storageState(page)) })
  await page.locator('.theme-switcher').click()
  steps.push({ step: 'clic en conmutador (dark -> light)', ...(await storageState(page)) })
  await page.locator('.theme-switcher').click()
  steps.push({ step: 'clic en conmutador (light -> dark)', ...(await storageState(page)) })
  await page.locator('button.colors').click()
  steps.push({ step: 'abrir desplegable de colores', ...(await storageState(page)) })
  await page.locator('.color-selection', { hasText: 'Amarillo' }).click()
  steps.push({ step: 'elegir Amarillo', ...(await storageState(page)) })
  await page.mouse.click(700, 500)
  steps.push({ step: 'clic fuera del desplegable', ...(await storageState(page)) })
  await page.reload()
  await page.locator('div.theme').waitFor()
  await page.waitForTimeout(300)
  steps.push({ step: 'recarga con estado guardado', ...(await storageState(page)) })
  await page.locator('button[title="Contraer barra lateral"]').click()
  steps.push({ step: 'colapsar sidebar (no persiste)', ...(await storageState(page)) })
  await page.reload()
  await page.locator('div.theme').waitFor()
  await page.waitForTimeout(300)
  steps.push({
    step: 'recarga tras colapsar sidebar',
    ...(await storageState(page)),
    collapsedClass: await page.locator('div.theme').evaluate((el) => el.classList.contains('collapsed')),
  })
  result.storage = steps
})

interface Probe {
  path: string
  status: number | null
  location: string | null
  error?: string
}

async function probe(baseUrl: string): Promise<Probe[]> {
  const ctx = await request.newContext({ baseURL: baseUrl, maxRedirects: 0, timeout: 20_000, ignoreHTTPSErrors: false })
  const rows: Probe[] = []
  let unreachable: string | null = null
  for (const p of REDIRECT_PROBE_PATHS) {
    if (unreachable) {
      rows.push({ path: p, status: null, location: null, error: `omitido: ${unreachable}` })
      continue
    }
    try {
      const res = await ctx.get(p)
      rows.push({ path: p, status: res.status(), location: res.headers()['location'] ?? null })
    } catch (e) {
      const error = String((e as Error).message).split('\n')[0]
      rows.push({ path: p, status: null, location: null, error })
      if (/timeout|ECONN|ENOTFOUND|EAI_AGAIN/i.test(error)) unreachable = error
    }
  }
  await ctx.dispose()
  return rows
}

test('d) estados HTTP y Location', async () => {
  test.setTimeout(120_000)
  const local = await probe(BASE_URL)
  // producción en el host configurado y en su variante con/sin "www"
  const prodUrl = new URL(PRODUCTION_URL)
  const otherHost = prodUrl.hostname.startsWith('www.') ? prodUrl.hostname.slice(4) : `www.${prodUrl.hostname}`
  const hosts = [PRODUCTION_URL.replace(/\/$/, ''), `${prodUrl.protocol}//${otherHost}`]
  const productionHosts: Record<string, unknown> = {}
  for (const host of hosts) {
    const rows = await probe(host)
    productionHosts[host] = { reachable: rows.some((r) => r.status !== null), rows }
  }
  result.http = {
    local: { baseUrl: BASE_URL, rows: local },
    production: productionHosts,
  }
})

test.afterAll(() => {
  writeJson(path.join(OUT_DIR, 'behavior.json'), { pages: PAGES.length, ...result })
})
