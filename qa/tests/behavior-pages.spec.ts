import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { BASE_URL, REFERENCE_DIR } from '../lib/env.ts'
import {
  CLOCK_BADGE,
  CLOCK_DEFAULT,
  DEFAULT_WIDTH,
  GITHUB_REPOS,
  GITHUB_USER,
  SEARCH_QUERIES,
  VIEWPORT_HEIGHT,
  type Theme,
} from '../lib/matrix.ts'
import { contextOptions, fixClock, installNetworkRules, seedStorage } from '../lib/setup.ts'

/**
 * Comportamiento de los scripts de página (fase 4, tareas 4.4 a 4.8):
 * búsqueda, badge, GitHub, utterances y 404. Se ejecuta contra `astro preview`
 * (TARGET=astro) y compara con `behavior.json` de la referencia.
 */

const USER_URL = 'https://api.github.com/users/davidmrgaona'
const REPOS_URL = 'https://api.github.com/users/davidmrgaona/repos?per_page=100'
const INDEX_GLOB = '**/search-index.json'

interface Observed {
  page: Page
  requests: string[]
  consoleErrors: string[]
  pageErrors: string[]
  /** Se cumple cuando llega la respuesta del índice de búsqueda (null si no hay). */
  indexResponse: Promise<unknown>
}

interface OpenOptions {
  theme?: Theme | null
  clock?: string
  width?: number
  /** Reglas de red extra, registradas tras las del arnés (tienen prioridad). */
  routes?: (context: BrowserContext) => Promise<void>
}

/** Abre una URL en un contexto determinista y registra peticiones y errores. */
async function open(
  browser: import('@playwright/test').Browser,
  url: string,
  options: OpenOptions = {},
): Promise<Observed & { status: number | null }> {
  const context = await browser.newContext(contextOptions(options.width ?? DEFAULT_WIDTH, VIEWPORT_HEIGHT))
  await installNetworkRules(context)
  await seedStorage(context, options.theme === undefined ? 'dark' : options.theme, 'none')
  if (options.routes) await options.routes(context)
  const page = await context.newPage()
  const indexResponse = page.waitForResponse(/search-index\.json/, { timeout: 20_000 }).catch(() => null)
  const observed: Observed = { page, requests: [], consoleErrors: [], pageErrors: [], indexResponse }
  page.on('request', (request) => observed.requests.push(request.url()))
  page.on('console', (message) => {
    if (message.type() === 'error') observed.consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => observed.pageErrors.push(error.message))
  await fixClock(page, options.clock ?? CLOCK_DEFAULT)
  const response = await page.goto(new URL(url, BASE_URL).toString(), { waitUntil: 'load' })
  await page.locator('div.theme').first().waitFor({ state: 'visible' })
  return { ...observed, status: response?.status() ?? null }
}

test.afterEach(async ({ browser }) => {
  for (const context of browser.contexts()) await context.close()
})

/** Errores de consola que no son fallos de red provocados a propósito. */
const realConsoleErrors = (o: Observed): string[] =>
  o.consoleErrors.filter((text) => !text.startsWith('Failed to load resource'))

const count = (requests: string[], url: string): number => requests.filter((r) => r === url).length

// ---------------------------------------------------------------------------
// Búsqueda
// ---------------------------------------------------------------------------

interface SearchState {
  url: string
  inputValue: string | null
  titles: string[]
  years: string[]
  noResults: boolean
  highlighted: string[]
}

const searchState = (page: Page): Promise<SearchState> =>
  page.evaluate(() => ({
    url: location.pathname + location.search,
    inputValue: (document.querySelector('#search') as HTMLInputElement | null)?.value ?? null,
    titles: Array.from(document.querySelectorAll('section a.post h3')).map((h) => h.textContent ?? ''),
    years: Array.from(document.querySelectorAll('article section h2')).map((h) => h.textContent ?? ''),
    noResults: !!Array.from(document.querySelectorAll('section p')).find((p) =>
      (p.textContent ?? '').includes('nada coincide'),
    ),
    highlighted: Array.from(document.querySelectorAll('h3 strong.highlighted')).map((s) => s.textContent ?? ''),
  }))

/** Espera a que llegue el índice y a que el script lo aplique. */
const indexLoaded = async (o: Observed): Promise<void> => {
  await o.indexResponse
  await o.page.waitForTimeout(100)
}

interface ReferenceSearch {
  typed: { url: string; inputValue: string; titles: string[]; noResults: boolean; yearHeadings: string[] }
  loaded: { url: string; inputValue: string; titles: string[]; noResults: boolean; yearHeadings: string[] }
}

const reference = JSON.parse(fs.readFileSync(path.join(REFERENCE_DIR, 'behavior.json'), 'utf8')) as {
  search: Record<string, ReferenceSearch>
  clearSearch: { steps: Array<{ step: string; url: string; inputValue: string; titles: string[] }> }
}

/** Orden del listado completo (fecha descendente): orden esperado de los resultados. */
const listingOrder = reference.search['""']!.typed.titles

/**
 * Diferencias aceptadas por el plan (5.3.5 y 6.3, punto 6) respecto a la
 * referencia, por consulta. Todo lo demás debe coincidir exactamente.
 */
const ACCEPTED: Record<
  string,
  { titles?: 'listing-order' | 'none'; titlesFrom?: string; typedUrl?: string }
> = {
  // el artefacto de indexar claves JSON (`title` coincidía con todo) no se reproduce
  '"title"': { titles: 'none' },
  // el orden dentro de un año es por fecha descendente, no el de inserción del índice
  '"d"': { titles: 'listing-order' },
  '"introducción"': { titles: 'listing-order' },
  // mejora 7b.9: el plegado de diacríticos hace que `introduccion` dé lo mismo que `introducción`
  '"introduccion"': { titles: 'listing-order', titlesFrom: '"introducción"' },
  '"desarrollo"': { titles: 'listing-order' },
  // encodeURIComponent en ?search=
  '"%"': { typedUrl: '/blog/?search=%25' },
  '" "': { typedUrl: '/blog/?search=%20' },
}

for (const query of SEARCH_QUERIES) {
  const key = JSON.stringify(query)
  const expected = reference.search[key]!
  const accepted = ACCEPTED[key] ?? {}

  const expectedTitles = (typedOrLoaded: 'typed' | 'loaded'): string[] => {
    const titles = reference.search[accepted.titlesFrom ?? key]![typedOrLoaded].titles
    if (accepted.titles === 'none') return []
    if (accepted.titles === 'listing-order') {
      return [...titles].sort((a, b) => listingOrder.indexOf(a) - listingOrder.indexOf(b))
    }
    return titles
  }

  test(`búsqueda ${key}: escribiendo en el campo`, async ({ browser }) => {
    const o = await open(browser, '/blog/', { clock: CLOCK_BADGE })
    await indexLoaded(o)
    await o.page.locator('#search').fill(query)
    await o.page.waitForTimeout(300)
    const state = await searchState(o.page)

    expect(state.inputValue).toBe(expected.typed.inputValue)
    expect(state.url).toBe(accepted.typedUrl ?? expected.typed.url)
    const want = expectedTitles('typed')
    expect(state.titles).toEqual(want)
    expect(state.noResults).toBe(want.length === 0 && query !== '')
    expect(state.years).toEqual(want.length > 0 ? ['2023'] : [])
    expect(o.pageErrors).toEqual([])
    expect(realConsoleErrors(o)).toEqual([])
  })

  test(`búsqueda ${key}: cargando ?search=`, async ({ browser }) => {
    const o = await open(browser, `/blog/?search=${encodeURIComponent(query)}`, { clock: CLOCK_BADGE })
    await indexLoaded(o)
    await o.page.waitForTimeout(300)
    const state = await searchState(o.page)

    expect(state.inputValue).toBe(expected.loaded.inputValue)
    expect(state.url).toBe(expected.loaded.url)
    const want = expectedTitles('loaded')
    expect(state.titles).toEqual(want)
    expect(state.noResults).toBe(want.length === 0 && query !== '')
    expect(o.pageErrors).toEqual([])
    expect(realConsoleErrors(o)).toEqual([])
  })
}

/** Valores esperados tras la fase 7b (5.3.5), medidos con el índice real. */
const SEARCH_AFTER_7B: Array<[string, number]> = [
  ['lider', 1],
  ['líder', 1],
  ['introducción', 3],
  ['introduccion', 3],
  ['INTRODUCCIÓN', 3],
  ['desarrollo', 2],
  ['diseno', 1],
  ['diseño', 1],
  ['ingenieria', 1],
  ['gestion', 1],
  ['git hub', 0],
  ['zzz', 0],
  ['title', 0],
  ['tags', 0],
  ['%', 0],
  ['   ', 0],
]

for (const [query, count] of SEARCH_AFTER_7B) {
  test(`búsqueda tras 7b.9 ${JSON.stringify(query)}: ${count} resultado(s)`, async ({ browser }) => {
    const o = await open(browser, '/blog/', { clock: CLOCK_BADGE })
    await indexLoaded(o)
    await o.page.locator('#search').fill(query)
    await o.page.waitForTimeout(200)
    const state = await searchState(o.page)
    expect(state.titles).toHaveLength(count)
    expect(state.noResults).toBe(count === 0)
    expect(o.pageErrors).toEqual([])
  })
}

test('búsqueda: con o sin tilde se obtienen los mismos posts y se resalta el texto acentuado', async ({ browser }) => {
  const o = await open(browser, '/blog/', { clock: CLOCK_BADGE })
  await indexLoaded(o)
  const titlesFor = async (query: string): Promise<string[]> => {
    await o.page.locator('#search').fill(query)
    return (await searchState(o.page)).titles
  }
  expect(await titlesFor('introduccion')).toEqual(await titlesFor('introducción'))
  expect(await titlesFor('diseno')).toEqual(await titlesFor('diseño'))
  await o.page.locator('#search').fill('introduccion')
  expect((await searchState(o.page)).highlighted).toEqual(['Introducción'])
})

test('búsqueda: la URL cambia al escribir y vuelve a /blog/ al vaciar el campo', async ({ browser }) => {
  const o = await open(browser, '/blog/')
  await indexLoaded(o)
  const input = o.page.locator('#search')
  const initial = await searchState(o.page)
  expect(initial.url).toBe(reference.clearSearch.steps[0]!.url)
  expect(initial.titles).toEqual(reference.clearSearch.steps[0]!.titles)

  await input.fill('lid')
  await o.page.waitForTimeout(200)
  const typed = await searchState(o.page)
  expect(typed.url).toBe(reference.clearSearch.steps[1]!.url)
  expect(typed.titles).toEqual(reference.clearSearch.steps[1]!.titles)

  await input.fill('')
  await o.page.waitForTimeout(200)
  const cleared = await searchState(o.page)
  // mejora 7b.10: la referencia dejaba `/blog/?search=lid`; ahora vuelve a `/blog/`
  expect(cleared.url).toBe('/blog/')
  expect(cleared.inputValue).toBe('')
  expect(cleared.titles).toEqual(reference.clearSearch.steps[2]!.titles)
  expect(cleared.titles).toEqual(listingOrder)
  expect(cleared.years).toEqual(['2023'])
  expect(cleared.noResults).toBe(false)

  // escribir de nuevo y borrar otra vez; vaciar un campo ya vacío no añade entradas
  await input.fill('zzz')
  await input.fill('')
  expect((await searchState(o.page)).url).toBe('/blog/')
  const entries = await o.page.evaluate(() => history.length)
  await input.fill('')
  expect(await o.page.evaluate(() => history.length)).toBe(entries)

  // al recargar tras borrar, el listado completo (sin consulta)
  await o.page.reload()
  await indexLoaded(o)
  const reloaded = await searchState(o.page)
  expect(reloaded.inputValue).toBe('')
  expect(reloaded.titles).toEqual(listingOrder)
})

test('búsqueda: cada pulsación añade una entrada al historial y se codifica la URL', async ({ browser }) => {
  const o = await open(browser, '/blog/')
  await indexLoaded(o)
  const before = await o.page.evaluate(() => history.length)
  await o.page.locator('#search').pressSequentially('lid')
  await o.page.waitForTimeout(200)
  expect(await o.page.evaluate(() => history.length)).toBe(before + 3)
  expect((await searchState(o.page)).url).toBe('/blog/?search=lid')

  await o.page.locator('#search').fill('git hub ñ')
  expect((await searchState(o.page)).url).toBe('/blog/?search=git%20hub%20%C3%B1')
})

test('búsqueda: resaltado de la coincidencia con el marcado original', async ({ browser }) => {
  const o = await open(browser, '/blog/', { clock: CLOCK_BADGE })
  await indexLoaded(o)
  await o.page.locator('#search').fill('LIDER')
  const h3 = o.page.locator('a.post h3')
  await expect(h3).toHaveCount(1)
  // mayúsculas del título, longitud de la consulta
  expect(await h3.innerHTML()).toBe(
    '<strong class="highlighted">Lider</strong>azgo y Dinámica de Equipo en Desarrollo: Influencia Sin Autoridad',
  )

  // un término en medio del título (consulta literal de varias palabras)
  await o.page.locator('#search').fill('de ver')
  expect(await h3.innerHTML()).toBe('Control <strong class="highlighted">de ver</strong>siones con Git y GitHub: Un aliado esencial para principiantes')

  // coincide por un tag y no por el título: sin resaltado
  await o.page.locator('#search').fill('influencia')
  expect((await searchState(o.page)).highlighted.length).toBe(1)
  await o.page.locator('#search').fill('gestión')
  const state = await searchState(o.page)
  expect(state.titles.length).toBe(1)
  expect(state.highlighted).toEqual([])
})

test('búsqueda: marcado de resultados idéntico al del listado', async ({ browser }) => {
  const o = await open(browser, '/blog/?search=lider', { clock: CLOCK_BADGE })
  await indexLoaded(o)
  const html = await o.page.locator('.search-bar + section').evaluate((el) => el.outerHTML)
  expect(html).toBe(
    '<section><section><h2>2023</h2><div class="posts"><a class="post new" href="/liderazgo-dinamica-equipo-desarrollo-influencia-sin-autoridad/" data-date="July 24, 2023"><span><span class="new-badge">¡Nuevo!</span><h3><strong class="highlighted">Lider</strong>azgo y Dinámica de Equipo en Desarrollo: Influencia Sin Autoridad</h3></span><div><time>Jul 24</time></div></a></div></section></section>',
  )

  await o.page.locator('#search').fill('zzz')
  expect(await o.page.locator('.search-bar + section').evaluate((el) => el.outerHTML)).toBe(
    '<section><p style="margin-top: 2rem;">Lo lamento, nada coincide con la búsqueda.</p></section>',
  )
})

test('búsqueda: caracteres especiales de regex no rompen nada', async ({ browser }) => {
  const o = await open(browser, '/blog/')
  await indexLoaded(o)
  for (const q of ['(', '.*', '[', '\\', '+', '$^', '?', '<img src=x onerror=alert(1)>']) {
    await o.page.locator('#search').fill(q)
    const state = await searchState(o.page)
    expect(state.noResults, JSON.stringify(q)).toBe(true)
  }
  expect(o.pageErrors).toEqual([])
  // el HTML de la consulta no se interpreta
  expect(await o.page.locator('.search-bar + section img').count()).toBe(0)
})

test('búsqueda: el icono enfoca el campo', async ({ browser }) => {
  const o = await open(browser, '/blog/')
  await o.page.locator('img.search-icon').click()
  await expect(o.page.locator('#search')).toBeFocused()
})

test('búsqueda: el índice llega tarde y se aplica la consulta de la URL y la escrita', async ({ browser }) => {
  const o = await open(browser, '/blog/?search=lider', {
    clock: CLOCK_BADGE,
    routes: async (context) => {
      await context.route(INDEX_GLOB, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 600))
        await route.continue()
      })
    },
  })
  // antes de que llegue el índice el campo ya tiene la consulta
  expect((await searchState(o.page)).inputValue).toBe('lider')
  await o.page.locator('#search').fill('desarrollo')
  await indexLoaded(o)
  await expect.poll(async () => (await searchState(o.page)).titles.length).toBe(2)
})

test('búsqueda: si el índice falla se deja el listado completo y se registra en consola', async ({ browser }) => {
  const o = await open(browser, '/blog/?search=lider', {
    routes: async (context) => {
      await context.route(INDEX_GLOB, (route) => route.abort())
    },
  })
  await o.page.waitForTimeout(400)
  const state = await searchState(o.page)
  expect(state.titles).toEqual(listingOrder)
  expect(o.pageErrors).toEqual([])
  expect(o.consoleErrors.some((text) => text.includes('índice de búsqueda'))).toBe(true)
})

test('búsqueda: el índice solo trae posts (7) con título, tags, slug y fecha', async ({ request }) => {
  const response = await request.get(new URL('/search-index.json', BASE_URL).toString())
  expect(response.status()).toBe(200)
  const index = (await response.json()) as Array<{ slug: string; title: string; tags: string[]; date: string }>
  expect(index).toHaveLength(7)
  expect(index.map((e) => e.title)).toEqual(listingOrder)
  for (const entry of index) {
    expect(Object.keys(entry).sort()).toEqual(['date', 'slug', 'tags', 'title'])
    expect(entry.slug).not.toContain('/')
    expect(entry.date).toMatch(/^[A-Z][a-z]+ \d{2}, \d{4}$/)
  }
})

// ---------------------------------------------------------------------------
// Badge "¡Nuevo!"
// ---------------------------------------------------------------------------

const newHrefs = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('a.post.new')).map((a) => a.getAttribute('href') ?? ''),
  )

/** `href` de los posts marcados como nuevos en un volcado de la referencia. */
function referenceNewHrefs(file: string): string[] {
  const html = fs.readFileSync(path.join(REFERENCE_DIR, 'dom', file), 'utf8')
  return [...html.matchAll(/class="post new" href="([^"]*)"/g)].map((m) => m[1]!)
}

for (const pageName of [
  { id: 'blog', url: '/blog/' },
  { id: 'home', url: '/' },
  { id: 'category', url: '/categories/desarrollo-web/' },
  { id: 'tag', url: '/tags/introduccion/' },
]) {
  test(`badge con el reloj de la referencia en ${pageName.id}`, async ({ browser }) => {
    const o = await open(browser, pageName.url, { clock: CLOCK_BADGE })
    await o.page.waitForTimeout(200)
    expect(await newHrefs(o.page)).toEqual(referenceNewHrefs(`${pageName.id}__dark.html`))
    // el texto del badge solo está en los nuevos
    const badges = await o.page.locator('a.post').evaluateAll((links) =>
      links.map((a) => [a.classList.contains('new'), a.querySelector('.new-badge')?.textContent ?? '']),
    )
    for (const [isNew, text] of badges) expect(text).toBe(isNew ? '¡Nuevo!' : '')
  })
}

test('badge: con el reloj por defecto (2026) no hay posts nuevos', async ({ browser }) => {
  const o = await open(browser, '/blog/', { clock: CLOCK_DEFAULT })
  await o.page.waitForTimeout(200)
  expect(await newHrefs(o.page)).toEqual([])
  expect(await o.page.locator('.new-badge:not(:empty)').count()).toBe(0)
})

test('badge: la regla es "menos de un mes" respecto al reloj del visitante', async ({ browser }) => {
  // 24-07-2023 es nuevo hasta el 24-08-2023 (hora local = UTC en el arnés)
  const lastDay = await open(browser, '/blog/', { clock: '2023-08-23T23:00:00Z' })
  await lastDay.page.waitForTimeout(200)
  expect(await newHrefs(lastDay.page)).toContain('/liderazgo-dinamica-equipo-desarrollo-influencia-sin-autoridad/')
  const after = await open(browser, '/blog/', { clock: '2023-08-24T00:00:01Z' })
  await after.page.waitForTimeout(200)
  expect(await newHrefs(after.page)).not.toContain('/liderazgo-dinamica-equipo-desarrollo-influencia-sin-autoridad/')
})

test('badge: se aplica a los resultados de la búsqueda', async ({ browser }) => {
  const o = await open(browser, '/blog/', { clock: CLOCK_BADGE })
  await indexLoaded(o)
  await o.page.locator('#search').fill('d')
  await expect.poll(async () => (await newHrefs(o.page)).length).toBe(2)
  expect(await newHrefs(o.page)).toEqual([
    '/lanzamiento-vs-aterrizaje/',
    '/liderazgo-dinamica-equipo-desarrollo-influencia-sin-autoridad/',
  ])
  expect(await o.page.locator('a.post.new .new-badge').allTextContents()).toEqual(['¡Nuevo!', '¡Nuevo!'])
})

test('badge: aparece también en las notas', async ({ browser }) => {
  const o = await open(browser, '/notes/', { clock: CLOCK_BADGE })
  await o.page.waitForTimeout(200)
  expect(await newHrefs(o.page)).toEqual(['/notes/que-es-un-kernel/'])
})

// ---------------------------------------------------------------------------
// GitHub: seguidores y estrellas
// ---------------------------------------------------------------------------

test('home: sustituye el texto de seguidores con una sola llamada', async ({ browser }) => {
  const o = await open(browser, '/', { clock: CLOCK_BADGE })
  const button = o.page.locator('.hero-buttons a.icon-button')
  await expect(button).toHaveText(`${GITHUB_USER.followers.toLocaleString('en-US')} Seguidores en Github`)
  expect(await button.textContent()).toBe('1,234 Seguidores en Github')
  expect(count(o.requests, USER_URL)).toBe(1)
  expect(count(o.requests, REPOS_URL)).toBe(0)
  expect(o.pageErrors).toEqual([])
  expect(realConsoleErrors(o)).toEqual([])
})

test('home: si la llamada falla el texto inicial se queda y no hay errores', async ({ browser }) => {
  const o = await open(browser, '/', {
    routes: async (context) => {
      await context.route(USER_URL, (route) => route.abort())
    },
  })
  await o.page.waitForTimeout(500)
  expect(await o.page.locator('.hero-buttons a.icon-button').textContent()).toBe('0 Seguidores en Github')
  expect(count(o.requests, USER_URL)).toBe(1)
  expect(o.pageErrors).toEqual([])
  expect(realConsoleErrors(o)).toEqual([])
})

for (const [name, body] of [
  ['error de la API', { message: 'API rate limit exceeded' }],
  ['respuesta sin número', { followers: 'muchos' }],
  ['respuesta que no es un objeto', 'texto'],
] as const) {
  test(`home: ${name} deja el valor inicial (sin NaN)`, async ({ browser }) => {
    const o = await open(browser, '/', {
      routes: async (context) => {
        await context.route(USER_URL, (route) =>
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            headers: { 'access-control-allow-origin': '*' },
            body: JSON.stringify(body),
          }),
        )
      },
    })
    await o.page.waitForTimeout(500)
    expect(await o.page.locator('.hero-buttons a.icon-button').textContent()).toBe('0 Seguidores en Github')
    expect(o.pageErrors).toEqual([])
  })
}

test('projects: una sola llamada y las estrellas con el marcado real', async ({ browser }) => {
  const o = await open(browser, '/projects/')
  await expect(o.page.locator('.stars img')).toHaveCount(GITHUB_REPOS.length)
  expect(count(o.requests, REPOS_URL)).toBe(1)
  expect(count(o.requests, USER_URL)).toBe(0)

  for (const repo of GITHUB_REPOS) {
    const stars = o.page.locator(`.project[data-repo="${repo.name}"] .stars`)
    const html = await stars.evaluate((el) => el.innerHTML.replace(/src="[^"]*"/, 'src="ASSET"'))
    expect(html).toBe(
      `<img src="ASSET" alt="Stargazers"><span><a href="https://github.com/davidmrgaona/${repo.name}/stargazers">${repo.stargazers_count}</a> stars on GitHub</span>`,
    )
    // el icono es el real (se carga)
    expect(await stars.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  }
  expect(o.pageErrors).toEqual([])
  expect(realConsoleErrors(o)).toEqual([])
})

test('projects: una llamada fallida deja .stars vacío y sin errores', async ({ browser }) => {
  const o = await open(browser, '/projects/', {
    routes: async (context) => {
      await context.route(REPOS_URL, (route) => route.abort())
    },
  })
  await o.page.waitForTimeout(500)
  expect(await o.page.locator('.stars').evaluateAll((els) => els.map((e) => e.innerHTML))).toEqual(['', '', '', '', ''])
  expect(count(o.requests, REPOS_URL)).toBe(1)
  expect(o.pageErrors).toEqual([])
  expect(realConsoleErrors(o)).toEqual([])
})

test('projects: una respuesta de error (objeto) no rompe la página', async ({ browser }) => {
  const o = await open(browser, '/projects/', {
    routes: async (context) => {
      await context.route(REPOS_URL, (route) =>
        route.fulfill({
          status: 403,
          contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify({ message: 'API rate limit exceeded' }),
        }),
      )
    },
  })
  await o.page.waitForTimeout(500)
  expect(await o.page.locator('.stars img').count()).toBe(0)
  expect(await o.page.locator('.project').count()).toBe(5)
  expect(o.pageErrors).toEqual([])
})

test('projects: solo se rellena el repositorio presente en la respuesta', async ({ browser }) => {
  const o = await open(browser, '/projects/', {
    routes: async (context) => {
      await context.route(REPOS_URL, (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify([{ name: 'GuildForge', stargazers_count: 12345 }]),
        }),
      )
    },
  })
  await expect(o.page.locator('.stars img')).toHaveCount(1)
  expect(await o.page.locator('.project[data-repo="davidmrgaona.com"] .stars').innerHTML()).toBe('')
  expect(await o.page.locator('.project[data-repo="GuildForge"] .stars a').textContent()).toBe(
    (12345).toLocaleString(),
  )
})

// ---------------------------------------------------------------------------
// Comentarios (utterances)
// ---------------------------------------------------------------------------

const POST = '/control-de-versiones-con-git-y-github/'

async function utterances(page: Page) {
  return page.evaluate(() => {
    const scripts = Array.from(document.querySelectorAll('script#utterances'))
    const first = scripts[0]
    return {
      total: scripts.length,
      inBox: document.querySelectorAll('section#comments > div > script#utterances').length,
      attrs: first ? Object.fromEntries(Array.from(first.attributes).map((a) => [a.name, a.value])) : null,
      async: first ? (first as HTMLScriptElement).async : null,
    }
  })
}

for (const [theme, expected] of [
  ['dark', 'github-dark'],
  ['light', 'github-light'],
  [null, 'github-dark'],
] as const) {
  test(`utterances: un único script con tema ${expected} (theme guardado: ${theme})`, async ({ browser }) => {
    const o = await open(browser, POST, { theme })
    await o.page.waitForTimeout(300)
    const found = await utterances(o.page)
    expect(found.total).toBe(1)
    expect(found.inBox).toBe(1)
    expect(found.async).toBe(true)
    expect(found.attrs).toEqual({
      async: '',
      src: 'https://utteranc.es/client.js',
      repo: 'davidmrgaona/comments',
      'issue-term': 'pathname',
      id: 'utterances',
      theme: expected,
      crossorigin: 'anonymous',
    })
    expect(o.pageErrors).toEqual([])
  })
}

test('utterances: no hay script fuera de los posts', async ({ browser }) => {
  for (const url of ['/', '/blog/', '/projects/', '/me/']) {
    const o = await open(browser, url)
    expect(await o.page.locator('script#utterances').count(), url).toBe(0)
  }
})

test('utterances: sigue siendo uno tras recargar', async ({ browser }) => {
  const o = await open(browser, POST)
  await o.page.reload()
  await o.page.locator('section#comments').waitFor()
  await o.page.waitForTimeout(300)
  expect((await utterances(o.page)).total).toBe(1)
})

test('utterances: con localStorage inaccesible se usa el tema activo (oscuro) y no hay errores', async ({ browser }) => {
  const context = await browser.newContext(contextOptions(DEFAULT_WIDTH, VIEWPORT_HEIGHT))
  await installNetworkRules(context)
  await context.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('bloqueado')
      },
    })
  })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(new URL(POST, BASE_URL).toString())
  await page.locator('section#comments').waitFor()
  await page.waitForTimeout(300)
  const found = await utterances(page)
  expect(found.total).toBe(1)
  expect(found.attrs?.['theme']).toBe('github-dark')
  expect(errors).toEqual([])
})

/** Instala un iframe simulado del widget que registra los mensajes recibidos. */
async function fakeUtterancesFrame(page: Page): Promise<void> {
  await page.evaluate(() => {
    const frame = document.createElement('iframe')
    frame.className = 'utterances-frame'
    document.querySelector('section#comments > div')?.appendChild(frame)
    const messages: unknown[][] = []
    const target = frame.contentWindow as unknown as { postMessage: (...args: unknown[]) => void }
    target.postMessage = (...args: unknown[]) => {
      messages.push(args)
    }
    ;(window as unknown as { __utterancesMessages: unknown[][] }).__utterancesMessages = messages
  })
}

const sentMessages = (page: Page): Promise<unknown[][]> =>
  page.evaluate(() => (window as unknown as { __utterancesMessages: unknown[][] }).__utterancesMessages)

test('utterances: al conmutar el tema envía set-theme al iframe sin recargar el widget', async ({ browser }) => {
  const o = await open(browser, POST, { theme: 'dark' })
  await o.page.waitForTimeout(300)
  await fakeUtterancesFrame(o.page)
  const toggle = o.page.locator('button.theme-switcher')

  await toggle.click()
  await expect.poll(() => sentMessages(o.page)).toEqual([[{ type: 'set-theme', theme: 'github-light' }, 'https://utteranc.es']])
  await toggle.click()
  await expect
    .poll(() => sentMessages(o.page))
    .toEqual([
      [{ type: 'set-theme', theme: 'github-light' }, 'https://utteranc.es'],
      [{ type: 'set-theme', theme: 'github-dark' }, 'https://utteranc.es'],
    ])
  expect((await utterances(o.page)).total).toBe(1)
  expect(o.pageErrors).toEqual([])
})

test('utterances: sin valor guardado, al conmutar desde el tema oscuro por defecto el widget pasa a claro', async ({
  browser,
}) => {
  const o = await open(browser, POST, { theme: null })
  await o.page.waitForTimeout(300)
  expect((await utterances(o.page)).attrs?.['theme']).toBe('github-dark')
  await fakeUtterancesFrame(o.page)
  await o.page.locator('button.theme-switcher').click()
  await expect.poll(() => sentMessages(o.page)).toEqual([[{ type: 'set-theme', theme: 'github-light' }, 'https://utteranc.es']])
})

// ---------------------------------------------------------------------------
// Enlace de correo de la plantilla de nota
// ---------------------------------------------------------------------------

for (const note of ['/notes/que-es-un-kernel/', '/notes/aprendizaje-continuo/']) {
  test(`correo: ${note} compone el mailto en el cliente y no lo expone en el HTML`, async ({ browser }) => {
    const html = await (await fetch(new URL(note, BASE_URL))).text()
    expect(html).not.toContain('href="mailto:')
    expect(html).not.toContain('hello@')
    expect(html).not.toContain('[at]')

    const o = await open(browser, note)
    const link = o.page.locator('a[data-user][data-domain]')
    await expect(link).toHaveCount(1)
    await expect(link).toHaveText('escribirme')
    await expect(link).toHaveAttribute('href', 'mailto:hello@davidmrgaona.com')
    expect(o.pageErrors).toEqual([])
  })

  test(`correo: ${note} sin JavaScript conserva un enlace funcional a /me/`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto(new URL(note, BASE_URL).toString())
    const link = page.locator('a[data-user][data-domain]')
    await expect(link).toHaveText('escribirme')
    await expect(link).toHaveAttribute('href', '/me/')
  })
}

// ---------------------------------------------------------------------------
// 404
// ---------------------------------------------------------------------------

test('404: una URL desconocida responde 404 con el layout y la barra lateral', async ({ browser }) => {
  const o = await open(browser, '/no-existe/')
  expect(o.status).toBe(404)
  await expect(o.page.locator('article h1')).toHaveText('404')
  expect(await o.page.locator('div.theme').getAttribute('class')).toBe('theme dark')
  expect(await o.page.locator('aside.sidebar').count()).toBe(1)
  expect(await o.page.locator('header.file-header button.desktop-only').count()).toBe(1)
  expect(o.pageErrors).toEqual([])
})

for (const url of ['/notes/no-existe/', '/resume/', '/algo/notes-raras/']) {
  test(`404: ${url} quita la barra lateral y la hamburguesa y añade no-sidebar`, async ({ browser }) => {
    const o = await open(browser, url)
    expect(o.status).toBe(404)
    await o.page.waitForTimeout(200)
    expect(await o.page.locator('div.theme').getAttribute('class')).toBe('theme dark no-sidebar')
    expect(await o.page.locator('aside.sidebar').count()).toBe(0)
    expect(await o.page.locator('header.file-header button.desktop-only').count()).toBe(0)
    expect(o.pageErrors).toEqual([])
  })
}

test('404: el script no actúa en las páginas normales', async ({ browser }) => {
  const o = await open(browser, '/notes/')
  expect(await o.page.locator('div.theme').getAttribute('class')).toBe('theme dark no-sidebar')
  const home = await open(browser, '/')
  expect(await home.page.locator('aside.sidebar').count()).toBe(1)
})
