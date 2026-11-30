import fs from 'node:fs'
import path from 'node:path'
import type { Browser, BrowserContext, Page } from '@playwright/test'
import { test, expect } from '../lib/fixtures.ts'
import { BASE_URL, REFERENCE_DIR } from '../lib/env.ts'
import { DEFAULT_WIDTH, VIEWPORT_HEIGHT, pageById } from '../lib/matrix.ts'
import { contextOptions, installNetworkRules } from '../lib/setup.ts'

/**
 * Comportamiento del "marco" (fase 4, tareas 4.1 a 4.3): tema, color primario,
 * barra lateral, hamburguesa y estado de sesión (decisión D3). Se ejecuta contra
 * `npm run preview` con TARGET=astro. No compara píxeles.
 *
 * No usa la home, los posts con comentarios ni /projects/ para nada que dependa
 * de scripts de página: solo de lo que añade `Layout.astro`.
 */

const POST_URL = pageById('postcode').url
const ME = pageById('me')
const POST = pageById('postcode')
const NOTES = pageById('notes')

interface ShellState {
  localStorage: Record<string, string>
  sessionStorage: Record<string, string>
  themeClass: string | null
  bodyBackground: string
  primaryVar: string
  colorsLabel: string | null
  switcherLabel: string | null
  switcherSrc: string | null
}

/** Mismas lecturas que `behavior.spec.ts` (c), más sessionStorage. */
const shellState = (page: Page): Promise<ShellState> =>
  page.evaluate(() => {
    const dump = (area: Storage): Record<string, string> => {
      const out: Record<string, string> = {}
      for (let i = 0; i < area.length; i++) {
        const key = area.key(i)
        // `__qa_seeded` es de las pruebas del arnés, no del sitio
        if (key && key !== '__qa_seeded') out[key] = area.getItem(key) ?? ''
      }
      return out
    }
    return {
      localStorage: dump(localStorage),
      sessionStorage: dump(sessionStorage),
      themeClass: document.querySelector('div.theme')?.className ?? null,
      bodyBackground: document.body.style.backgroundColor,
      primaryVar: document.documentElement.style.getPropertyValue('--primary'),
      colorsLabel: document.querySelector('button.colors > span')?.textContent ?? null,
      switcherLabel: document.querySelector('.theme-switcher span')?.textContent ?? null,
      switcherSrc: document.querySelector('.theme-switcher img')?.getAttribute('src') ?? null,
    }
  })

const classes = (page: Page): Promise<string[]> =>
  page.locator('div.theme').evaluate((el) => Array.from(el.classList).sort())

interface CategoryRow {
  name: string
  collapsed: boolean
  caret: string
}

const categoryRows = (page: Page): Promise<CategoryRow[]> =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('.sidebar .categories > button.category')).map((button) => ({
      name: button.querySelector('span')?.textContent ?? '',
      collapsed: button.nextElementSibling?.classList.contains('collapsed') ?? true,
      caret: button.querySelector('svg')?.style.transform ?? '',
    })),
  )

const openNames = async (page: Page): Promise<string[]> =>
  (await categoryRows(page)).filter((row) => !row.collapsed).map((row) => row.name)

const session = (page: Page, key: string): Promise<string | null> =>
  page.evaluate((k) => sessionStorage.getItem(k), key)

/** Errores de página y de consola que no sean los de terceros bloqueados a propósito. */
function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errors.push(m.text())
  })
  return errors
}

interface RawOptions {
  /** Script que se ejecuta antes que los de la página, en cada documento. */
  init?: string
  /** Aborta los módulos de Astro: solo corren los scripts en línea. */
  blockModules?: boolean
  width?: number
}

/** Contexto propio, sin la siembra de almacenamiento del arnés. */
async function openRaw(browser: Browser, url: string, options: RawOptions = {}) {
  const context: BrowserContext = await browser.newContext(
    contextOptions(options.width ?? DEFAULT_WIDTH, VIEWPORT_HEIGHT),
  )
  await installNetworkRules(context)
  if (options.blockModules) await context.route('**/_astro/*.js', (route) => route.abort())
  if (options.init) await context.addInitScript(options.init)
  const page = await context.newPage()
  const errors = watchErrors(page)
  await page.goto(new URL(url, BASE_URL).toString(), { waitUntil: 'load' })
  await page.locator('div.theme').waitFor()
  return { context, page, errors }
}

/** Siembra el almacenamiento una sola vez por pestaña (sobrevive a recargas y navegación). */
const seed = (local: Record<string, string>, sess: Record<string, string> = {}): string => `
  try {
    if (!sessionStorage.getItem('__seed')) {
      sessionStorage.setItem('__seed', '1')
      localStorage.clear()
      for (const [k, v] of Object.entries(${JSON.stringify(local)})) localStorage.setItem(k, v)
      for (const [k, v] of Object.entries(${JSON.stringify(sess)})) sessionStorage.setItem(k, v)
    }
  } catch {}
`

const BLOCK_STORAGE = `
  for (const name of ['localStorage', 'sessionStorage']) {
    Object.defineProperty(window, name, {
      configurable: true,
      get() { throw new DOMException('denied', 'SecurityError') },
    })
  }
`

// ---------------------------------------------------------------------------
// 1. Contenido del almacenamiento frente a behavior.json (referencia Gatsby)
// ---------------------------------------------------------------------------

interface GoldenStep {
  step: string
  localStorage: Record<string, string>
  themeClass: string
  bodyBackground: string
  primaryVar: string
  colorsLabel: string
  switcherLabel: string
}

const golden = JSON.parse(fs.readFileSync(path.join(REFERENCE_DIR, 'behavior.json'), 'utf8')) as {
  storage: GoldenStep[]
}

test('localStorage y estado visible tras cada interacción coinciden con behavior.json', async ({ openPage }) => {
  const page = await openPage(ME, { theme: null })
  const errors = watchErrors(page)
  const actual: ShellState[] = []
  actual.push(await shellState(page))
  await page.locator('.theme-switcher').click()
  actual.push(await shellState(page))
  await page.locator('.theme-switcher').click()
  actual.push(await shellState(page))
  await page.locator('button.colors').click()
  actual.push(await shellState(page))
  await page.locator('.color-selection', { hasText: 'Amarillo' }).click()
  actual.push(await shellState(page))
  await page.mouse.click(700, 500)
  actual.push(await shellState(page))
  await page.reload()
  await page.locator('div.theme').waitFor()
  actual.push(await shellState(page))

  // Los 7 primeros pasos de la referencia (hasta la recarga con estado guardado).
  expect(golden.storage.length).toBeGreaterThanOrEqual(7)
  golden.storage.slice(0, 7).forEach((ref, i) => {
    const got = actual[i]!
    const where = `paso ${i + 1}: ${ref.step}`
    expect(got.localStorage, where).toEqual(ref.localStorage)
    expect(got.themeClass, where).toBe(ref.themeClass)
    expect(got.bodyBackground, where).toBe(ref.bodyBackground)
    expect(got.primaryVar, where).toBe(ref.primaryVar)
    expect(got.colorsLabel, where).toBe(ref.colorsLabel)
    expect(got.switcherLabel, where).toBe(ref.switcherLabel)
  })
  // Hasta aquí no se escribió nada en sessionStorage.
  for (const s of actual) expect(s.sessionStorage).toEqual({})

  // Colapsar la barra: la referencia no persiste (pasos 8 y 9); con D3 sí, en sessionStorage.
  await page.locator('button[title="Contraer barra lateral"]').click()
  let state = await shellState(page)
  expect(state.localStorage).toEqual(golden.storage[7]!.localStorage)
  expect(state.sessionStorage).toEqual({ sidebar: 'collapsed' })
  await page.reload()
  await page.locator('div.theme').waitFor()
  state = await shellState(page)
  expect(state.localStorage).toEqual(golden.storage[8]!.localStorage)
  expect((await classes(page)).includes('collapsed')).toBe(true) // diferencia aceptada (6.3, punto 5)
  expect(errors).toEqual([])
})

// ---------------------------------------------------------------------------
// 2. Tema
// ---------------------------------------------------------------------------

test.describe('tema', () => {
  test('estado inicial sin valor guardado: oscuro, sin fondo en línea y sin escribir nada', async ({ openPage }) => {
    const page = await openPage(ME, { theme: null })
    const s = await shellState(page)
    expect(s.themeClass).toBe('theme dark')
    expect(s.bodyBackground).toBe('')
    expect(s.localStorage).toEqual({})
    expect(s.sessionStorage).toEqual({})
    expect(s.switcherLabel).toBe('Dark')
    expect(await page.locator('style#pre-bg').count()).toBe(0)
  })

  test('el conmutador cambia clase, fondo, etiqueta e imagen, y la clase va en div.theme (no en html ni body)', async ({
    openPage,
  }) => {
    const page = await openPage(ME, { theme: null })
    const moonSrc = (await shellState(page)).switcherSrc
    await page.locator('.theme-switcher').click()
    const s = await shellState(page)
    expect(s.themeClass).toBe('theme light')
    expect(s.bodyBackground).toBe('white')
    expect(s.switcherLabel).toBe('Light')
    expect(s.switcherSrc).not.toBe(moonSrc)
    expect(s.switcherSrc).toBe(await page.locator('.theme-switcher img').getAttribute('data-sun-src'))
    expect(await page.evaluate(() => document.documentElement.className + '|' + document.body.className)).toBe('|')
    await page.locator('.theme-switcher').click()
    expect((await shellState(page)).switcherSrc).toBe(moonSrc)
    expect(await page.locator('.theme-switcher img').getAttribute('data-moon-src')).toBe(moonSrc)
  })

  test('el icono de Astro del pie es la variante del tema activo y cambia al pulsar el conmutador, en ambos sentidos', async ({
    openPage,
  }) => {
    const page = await openPage(ME, { theme: null })
    const icon = page.locator('footer.footer img[data-dark-src]')
    const dark = (await icon.getAttribute('data-dark-src'))!
    const light = (await icon.getAttribute('data-light-src'))!
    expect(dark).not.toBe(light)
    expect(await icon.getAttribute('src')).toBe(dark)
    await page.locator('.theme-switcher').click()
    expect(await icon.getAttribute('src')).toBe(light)
    await page.locator('.theme-switcher').click()
    expect(await icon.getAttribute('src')).toBe(dark)
    // solo el icono de Astro tiene variantes; el resto del pie no cambia
    expect(await page.locator('footer.footer img[data-light-src]').count()).toBe(1)
  })

  test('en el pie, Privacidad se abre en la misma pestaña y RSS en una nueva', async ({ openPage }) => {
    const page = await openPage(ME, { theme: null })
    const privacy = page.locator('footer.footer a[href="/privacy/"]')
    expect(await privacy.getAttribute('target')).toBeNull()
    expect(await privacy.getAttribute('rel')).toBeNull()
    const rss = page.locator('footer.footer a[href="/rss.xml"]')
    expect(await rss.getAttribute('target')).toBe('_blank')
    expect(await rss.getAttribute('rel')).toBe('noopener noreferrer')
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`el tema ${theme} guardado persiste tras recargar y tras navegar`, async ({ openPage }) => {
      const page = await openPage(ME, { theme })
      const bg = theme === 'light' ? 'white' : 'rgb(39, 39, 39)'
      const label = theme === 'light' ? 'Light' : 'Dark'
      const check = async () => {
        const s = await shellState(page)
        expect(s.themeClass).toBe(`theme ${theme}`)
        expect(s.bodyBackground).toBe(bg)
        expect(s.switcherLabel).toBe(label)
        expect(s.localStorage).toEqual({ theme })
        expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
          theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(39, 39, 39)',
        )
      }
      await check()
      await page.reload()
      await check()
      await page.locator('.navbar a[href="/blog/"]').click()
      await page.waitForURL('**/blog/')
      await check()
    })
  }

  test('un cambio de tema por clic persiste al recargar y al navegar', async ({ openPage }) => {
    const page = await openPage(ME, { theme: null })
    await page.locator('.theme-switcher').click() // dark -> light
    await page.reload()
    expect((await shellState(page)).themeClass).toBe('theme light')
    await page.locator('.navbar a[href="/projects/"]').click()
    await page.waitForURL('**/projects/')
    const s = await shellState(page)
    expect(s.themeClass).toBe('theme light')
    expect(s.localStorage).toEqual({ theme: 'light' })
  })

  test('valores guardados distintos de dark/light se ignoran', async ({ browser }) => {
    const { context, page, errors } = await openRaw(browser, ME.url, { init: seed({ theme: 'blue' }) })
    const s = await shellState(page)
    expect(s.themeClass).toBe('theme dark')
    expect(s.bodyBackground).toBe('')
    expect(await page.locator('style#pre-bg').count()).toBe(0)
    await page.locator('.theme-switcher').click()
    expect((await shellState(page)).localStorage).toEqual({ theme: 'light' })
    expect(errors).toEqual([])
    await context.close()
  })
})

// ---------------------------------------------------------------------------
// 3. Anti-parpadeo (scripts en línea, sin módulos)
// ---------------------------------------------------------------------------

test.describe('sin parpadeo', () => {
  const snapshotAtDcl = `
    document.addEventListener('DOMContentLoaded', () => {
      const root = document.querySelector('div.theme')
      window.__dcl = {
        themeClass: root ? root.className : null,
        inlineBg: document.body.style.backgroundColor,
        computedBg: getComputedStyle(document.body).backgroundColor,
        primary: document.documentElement.style.getPropertyValue('--primary'),
        preBg: !!document.getElementById('pre-bg'),
        label: document.querySelector('.theme-switcher span')?.textContent ?? null,
        switcherSrc: document.querySelector('.theme-switcher img')?.getAttribute('src') ?? null,
        moonSrc: document.querySelector('.theme-switcher img')?.getAttribute('data-moon-src') ?? null,
        sunSrc: document.querySelector('.theme-switcher img')?.getAttribute('data-sun-src') ?? null,
      }
    })
  `
  interface Dcl {
    themeClass: string | null
    inlineBg: string
    computedBg: string
    primary: string
    preBg: boolean
    label: string | null
    switcherSrc: string | null
    moonSrc: string | null
    sunSrc: string | null
  }
  const dcl = (page: Page): Promise<Dcl> => page.evaluate(() => (window as unknown as { __dcl: Dcl }).__dcl)

  for (const [theme, bg, rgb] of [
    ['light', 'white', 'rgb(255, 255, 255)'],
    ['dark', 'rgb(39, 39, 39)', 'rgb(39, 39, 39)'],
  ] as const) {
    test(`con ${theme} guardado, en DOMContentLoaded y con los módulos bloqueados div.theme y el fondo ya son ${theme}`, async ({
      browser,
    }) => {
      const { context, page, errors } = await openRaw(browser, POST_URL, {
        init: seed({ theme, primary: '#ff5a55' }) + snapshotAtDcl,
        blockModules: true,
      })
      const s = await dcl(page)
      expect(s.themeClass).toBe(`theme ${theme}`)
      expect(s.inlineBg).toBe(bg)
      expect(s.computedBg).toBe(rgb)
      expect(s.primary).toBe('#ff5a55')
      expect(s.preBg).toBe(false) // el script de div.theme retira el estilo provisional
      // sin módulos: el texto y la imagen del conmutador los fija el script en línea tras FileHeader
      expect(s.label).toBe(theme === 'light' ? 'Light' : 'Dark')
      expect(s.switcherSrc).toBe(theme === 'light' ? s.sunSrc : s.moonSrc)
      expect(s.sunSrc).not.toBe(s.moonSrc)
      expect(errors).toEqual([])
      await context.close()
    })
  }

  test('con light guardado, el conmutador ya muestra "Light" y el sol en DOMContentLoaded, sin módulos', async ({
    browser,
  }) => {
    const { context, page, errors } = await openRaw(browser, ME.url, {
      init: seed({ theme: 'light' }) + snapshotAtDcl,
      blockModules: true,
    })
    const s = await dcl(page)
    expect(s.label).toBe('Light')
    expect(s.switcherSrc).toBe(s.sunSrc)
    // los módulos no corrieron (están bloqueados): lo hizo el script en línea
    expect(await page.locator('.theme-switcher img').getAttribute('src')).toBe(s.sunSrc)
    expect(errors).toEqual([])
    await context.close()
  })

  test('sin tema guardado, con tema corrupto o con el almacenamiento bloqueado el conmutador queda como el build (Dark y luna)', async ({
    browser,
  }) => {
    for (const init of [seed({}), seed({ theme: 'blue' }), BLOCK_STORAGE]) {
      const { context, page, errors } = await openRaw(browser, ME.url, {
        init: init + snapshotAtDcl,
        blockModules: true,
      })
      const s = await dcl(page)
      expect(s.label).toBe('Dark')
      expect(s.switcherSrc).toBe(s.moonSrc)
      expect(errors).toEqual([])
      await context.close()
    }
  })

  const footerSnapshotAtDcl = `
    document.addEventListener('DOMContentLoaded', () => {
      const img = document.querySelector('footer.footer img[data-dark-src]')
      window.__footer = img
        ? { src: img.getAttribute('src'), dark: img.dataset.darkSrc, light: img.dataset.lightSrc }
        : null
    })
  `
  const footerAtDcl = (page: Page) =>
    page.evaluate(
      () => (window as unknown as { __footer: { src: string; dark: string; light: string } | null }).__footer,
    )

  for (const theme of ['light', 'dark'] as const) {
    test(`con ${theme} guardado, en DOMContentLoaded y sin módulos el icono de Astro del pie ya es la variante ${theme}`, async ({
      browser,
    }) => {
      const { context, page, errors } = await openRaw(browser, POST_URL, {
        init: seed({ theme }) + footerSnapshotAtDcl,
        blockModules: true,
      })
      const f = await footerAtDcl(page)
      expect(f).not.toBeNull()
      expect(f!.dark).not.toBe(f!.light)
      expect(f!.src).toBe(theme === 'light' ? f!.light : f!.dark)
      expect(errors).toEqual([])
      await context.close()
    })
  }

  test('sin tema guardado, con tema corrupto o con el almacenamiento bloqueado el icono del pie queda en la variante por defecto (tema oscuro)', async ({
    browser,
  }) => {
    for (const init of [seed({}), seed({ theme: 'blue' }), BLOCK_STORAGE]) {
      const { context, page, errors } = await openRaw(browser, ME.url, {
        init: init + footerSnapshotAtDcl,
        blockModules: true,
      })
      const f = await footerAtDcl(page)
      expect(f!.src).toBe(f!.dark)
      expect(errors).toEqual([])
      await context.close()
    }
  })

  test('el script de <head> ya fijó el fondo antes de que exista el body (style#pre-bg)', async ({ browser }) => {
    const { context, page } = await openRaw(browser, ME.url, {
      init:
        seed({ theme: 'light' }) +
        `new MutationObserver((records, observer) => {
           const pre = document.getElementById('pre-bg')
           if (pre) { window.__pre = pre.textContent; observer.disconnect() }
         }).observe(document, { childList: true, subtree: true })`,
      blockModules: true,
    })
    expect(await page.evaluate(() => (window as unknown as { __pre?: string }).__pre)).toBe(
      'body{background-color:white}',
    )
    await context.close()
  })

  test('sin valores guardados los scripts en línea no hacen nada', async ({ browser }) => {
    const { context, page } = await openRaw(browser, POST_URL, { init: seed({}) + snapshotAtDcl, blockModules: true })
    const s = await dcl(page)
    expect(s.themeClass).toBe('theme dark')
    expect(s.inlineBg).toBe('')
    expect(s.primary).toBe('')
    expect(s.preBg).toBe(false)
    expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(1) // solo __seed
    await context.close()
  })
})

// ---------------------------------------------------------------------------
// 4. Color primario
// ---------------------------------------------------------------------------

test.describe('color primario', () => {
  test('estado inicial: la UI muestra Indigo (#757FF8) mientras --primary sigue en el valor CSS por defecto', async ({
    openPage,
  }) => {
    const page = await openPage(ME, { theme: null, color: 'none' })
    const s = await shellState(page)
    expect(s.colorsLabel).toBe('Indigo')
    expect(s.primaryVar).toBe('')
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--primary').trim())).toBe(
      '#7d87ff',
    )
    expect(await page.locator('button.colors > .color > span').evaluate((el) => (el as HTMLElement).style.background)).toBe(
      'rgb(117, 127, 248)',
    )
    expect(await page.locator('.color-selection > span').allTextContents()).toEqual([
      'Amarillo',
      'Rojo',
      'Verde',
    ])
  })

  test('desplegable: abre, elige, cierra al elegir, y cierra con mousedown fuera', async ({ openPage }) => {
    const page = await openPage(ME, { theme: 'dark' })
    const button = page.locator('button.colors')
    await expect(button).not.toHaveClass(/open/)

    await button.click()
    await expect(button).toHaveClass(/open/)
    await expect(page.locator('.colors-dropdown')).toBeVisible()

    await page.locator('.color-selection', { hasText: 'Rojo' }).click()
    await expect(button).not.toHaveClass(/open/) // el clic burbujea al botón y lo cierra
    let s = await shellState(page)
    expect(s.primaryVar).toBe('#ff5a55')
    expect(s.localStorage).toEqual({ theme: 'dark', primary: '#ff5a55' })
    expect(s.colorsLabel).toBe('Rojo')
    expect(await page.locator('button.colors > .color > span').evaluate((el) => (el as HTMLElement).style.background)).toBe(
      'rgb(255, 90, 85)',
    )
    expect(await page.locator('.color-selection > span').allTextContents()).toEqual(['Indigo', 'Amarillo', 'Verde'])

    // reabrir y cerrar pulsando de nuevo el botón
    await button.click()
    await expect(button).toHaveClass(/open/)
    await button.click()
    await expect(button).not.toHaveClass(/open/)

    // abrir y cerrar con mousedown fuera (sin clic completo)
    await button.click()
    await expect(button).toHaveClass(/open/)
    await page.mouse.move(700, 500)
    await page.mouse.down()
    await expect(button).not.toHaveClass(/open/)
    await page.mouse.up()
    s = await shellState(page)
    expect(s.primaryVar).toBe('#ff5a55')
  })

  test('un mousedown dentro del botón no lo cierra', async ({ openPage }) => {
    const page = await openPage(ME, { theme: 'dark' })
    const button = page.locator('button.colors')
    await button.click()
    const box = await page.locator('.colors-dropdown .color-selection').first().boundingBox()
    expect(box).not.toBeNull()
    await page.mouse.move(box!.x + 5, box!.y + 5)
    await page.mouse.down()
    await expect(button).toHaveClass(/open/)
    await page.mouse.up()
  })

  for (const [id, name, value] of [
    ['757FF8', 'Indigo', '#757FF8'],
    ['ffb038', 'Amarillo', '#ffb038'],
    ['ff5a55', 'Rojo', '#ff5a55'],
    ['74CF74', 'Verde', '#74CF74'],
  ] as const) {
    test(`el color ${name} guardado persiste tras recargar y navegar`, async ({ openPage }) => {
      const page = await openPage(ME, { theme: 'dark', color: id })
      const check = async () => {
        const s = await shellState(page)
        expect(s.primaryVar).toBe(value)
        expect(s.colorsLabel).toBe(name)
        expect(s.localStorage).toEqual({ theme: 'dark', primary: value })
        expect(await page.locator('.color-selection').count()).toBe(3)
        expect(await page.locator('.color-selection > span').allTextContents()).not.toContain(name)
      }
      await check()
      await page.reload()
      await check()
      await page.locator('.navbar a[href="/blog/"]').click()
      await page.waitForURL('**/blog/')
      await check()
    })
  }

  test('valor guardado fuera de la paleta: etiqueta vacía y las 4 opciones', async ({ browser }) => {
    const { context, page, errors } = await openRaw(browser, ME.url, { init: seed({ primary: '#123456' }) })
    const s = await shellState(page)
    expect(s.colorsLabel).toBe('')
    expect(s.primaryVar).toBe('#123456')
    expect(await page.locator('.color-selection').count()).toBe(4)
    expect(errors).toEqual([])
    await context.close()
  })

  test('valor corrupto (no hexadecimal): se ignora y la UI queda como el build', async ({ browser }) => {
    const { context, page, errors } = await openRaw(browser, ME.url, { init: seed({ primary: 'red;x' }) })
    const s = await shellState(page)
    expect(s.colorsLabel).toBe('Indigo')
    expect(s.primaryVar).toBe('')
    expect(await page.locator('.color-selection').count()).toBe(3)
    expect(errors).toEqual([])
    await context.close()
  })
})

// ---------------------------------------------------------------------------
// 5. Barra lateral, hamburguesa y estado de sesión (D3)
// ---------------------------------------------------------------------------

test.describe('barra lateral', () => {
  test('en un post sus categorías salen abiertas desde el build y el resto cerradas, con el caret girado', async ({
    openPage,
  }) => {
    const page = await openPage(POST, { theme: 'dark' })
    const rows = await categoryRows(page)
    expect(rows.length).toBe(14)
    const open = rows.filter((r) => !r.collapsed)
    expect(open.length).toBeGreaterThan(0)
    for (const row of rows) expect(row.caret).toBe(row.collapsed ? 'rotate(-90deg)' : '')
    expect(await page.locator('.sidebar nav:not(.collapsed) a.active').count()).toBe(open.length)
    expect(await session(page, 'categories')).toBeNull()
    expect(await session(page, 'sidebar')).toBeNull()
  })

  test('abrir y cerrar una categoría alterna nav.collapsed y el caret, y guarda la lista', async ({ openPage }) => {
    const page = await openPage(ME, { theme: 'dark' })
    expect((await categoryRows(page)).every((r) => r.collapsed)).toBe(true)
    const buttons = page.locator('.sidebar .categories > button.category')

    await buttons.nth(2).click()
    let rows = await categoryRows(page)
    expect(rows[2]).toMatchObject({ collapsed: false, caret: '' })
    expect(rows[0]).toMatchObject({ collapsed: true, caret: 'rotate(-90deg)' })
    expect(JSON.parse((await session(page, 'categories')) ?? 'null')).toEqual([rows[2]!.name])

    await buttons.nth(5).click()
    rows = await categoryRows(page)
    expect(JSON.parse((await session(page, 'categories')) ?? 'null')).toEqual([rows[2]!.name, rows[5]!.name])

    await buttons.nth(2).click()
    rows = await categoryRows(page)
    expect(rows[2]).toMatchObject({ collapsed: true, caret: 'rotate(-90deg)' })
    expect(JSON.parse((await session(page, 'categories')) ?? 'null')).toEqual([rows[5]!.name])
    // localStorage intacto
    expect((await shellState(page)).localStorage).toEqual({ theme: 'dark' })
  })

  test('las categorías abiertas se conservan al navegar y al recargar, y no en otra pestaña', async ({ browser }) => {
    const { context, page } = await openRaw(browser, ME.url)
    const buttons = page.locator('.sidebar .categories > button.category')
    await buttons.nth(1).click()
    await buttons.nth(4).click()
    const expected = (await openNames(page)).sort()
    expect(expected.length).toBe(2)

    await page.locator('.navbar a[href="/blog/"]').click()
    await page.waitForURL('**/blog/')
    expect((await openNames(page)).sort()).toEqual(expected)

    await page.reload()
    expect((await openNames(page)).sort()).toEqual(expected)

    // otra pestaña del mismo contexto: sessionStorage propio, sin estado
    const other = await context.newPage()
    await other.goto(new URL('/blog/', BASE_URL).toString())
    expect(await openNames(other)).toEqual([])
    expect(await session(other, 'categories')).toBeNull()
    await context.close()
  })

  test('"contraer todo" cierra todas, gira los caret y guarda la lista vacía', async ({ openPage }) => {
    const page = await openPage(POST, { theme: 'dark' })
    expect((await openNames(page)).length).toBeGreaterThan(0)
    await page.locator('.sidebar .collapse-categories').click()
    const rows = await categoryRows(page)
    expect(rows.every((r) => r.collapsed && r.caret === 'rotate(-90deg)')).toBe(true)
    expect(await session(page, 'categories')).toBe('[]')
    // abrir una después: solo esa queda en la lista
    await page.locator('.sidebar .categories > button.category').nth(0).click()
    expect(JSON.parse((await session(page, 'categories')) ?? 'null')).toEqual([rows[0]!.name])
  })

  test('la auto-expansión del post actual se aplica encima del estado restaurado y no borra la lista guardada', async ({
    browser,
  }) => {
    const { context, page, errors } = await openRaw(browser, POST_URL)
    const initialOpen = (await openNames(page)).sort()
    await page.locator('.sidebar .collapse-categories').click()
    expect(await openNames(page)).toEqual([])

    await page.reload()
    expect((await openNames(page)).sort()).toEqual(initialOpen) // re-expandida encima de la lista vacía
    expect(await session(page, 'categories')).toBe('[]') // la lista guardada no se toca

    // una lista que contiene otra categoría: la unión de ambas
    const all = (await categoryRows(page)).map((r) => r.name)
    const extra = all.find((n) => !initialOpen.includes(n))!
    await page.evaluate((v) => sessionStorage.setItem('categories', v), JSON.stringify([extra]))
    await page.reload()
    expect((await openNames(page)).sort()).toEqual([...initialOpen, extra].sort())
    expect(await session(page, 'categories')).toBe(JSON.stringify([extra]))
    for (const row of await categoryRows(page)) expect(row.caret).toBe(row.collapsed ? 'rotate(-90deg)' : '')
    expect(errors).toEqual([])
    await context.close()
  })

  test('al ir a otro post con la lista vacía guardada quedan abiertas solo las categorías de ese post', async ({
    browser,
  }) => {
    const { context, page } = await openRaw(browser, POST_URL)
    await page.locator('.sidebar .collapse-categories').click()
    const href = await page.locator('.sidebar nav a:not(.active)').first().getAttribute('href')
    await page.goto(new URL(href!, BASE_URL).toString())
    const open = await page.locator('.sidebar nav:not(.collapsed)').count()
    expect(open).toBeGreaterThan(0)
    expect(open).toBe(await page.locator('.sidebar nav:has(a.active)').count())
    expect(await page.locator('.sidebar nav:not(.collapsed):has(a.active)').count()).toBe(open)
    expect(await session(page, 'categories')).toBe('[]')
    await context.close()
  })
})

test.describe('hamburguesa', () => {
  test('alterna collapsed en div.theme y guarda sessionStorage.sidebar', async ({ openPage }) => {
    const page = await openPage(ME, { theme: 'dark' })
    expect(await classes(page)).toEqual(['dark', 'theme'])
    await page.locator('button[title="Contraer barra lateral"]').click()
    expect(await classes(page)).toEqual(['collapsed', 'dark', 'theme'])
    expect(await session(page, 'sidebar')).toBe('collapsed')
    await page.locator('button[title="Contraer barra lateral"]').click()
    expect(await classes(page)).toEqual(['dark', 'theme'])
    expect(await session(page, 'sidebar')).toBe('expanded')
    expect((await shellState(page)).localStorage).toEqual({ theme: 'dark' })
  })

  test('el colapso se conserva al navegar (incluida una ruta sin barra) y al recargar, sin pisar tema ni no-sidebar', async ({
    openPage,
  }) => {
    const page = await openPage(ME, { theme: 'light' })
    await page.locator('button[title="Contraer barra lateral"]').click()
    await page.reload()
    expect(await classes(page)).toEqual(['collapsed', 'light', 'theme'])

    await page.goto(new URL(NOTES.url, BASE_URL).toString())
    expect(await classes(page)).toEqual(['collapsed', 'light', 'no-sidebar', 'theme'])
    expect(await page.locator('button[title="Contraer barra lateral"]').count()).toBe(0)
    expect((await shellState(page)).bodyBackground).toBe('white')

    await page.locator('.theme-switcher').click() // light -> dark en una ruta no-sidebar y colapsada
    expect(await classes(page)).toEqual(['collapsed', 'dark', 'no-sidebar', 'theme'])

    await page.goto(new URL(POST_URL, BASE_URL).toString())
    expect(await classes(page)).toEqual(['collapsed', 'dark', 'theme'])
    // expandir de nuevo y navegar: ya no queda colapsada
    await page.locator('button[title="Contraer barra lateral"]').click()
    await page.goto(new URL(NOTES.url, BASE_URL).toString())
    expect(await classes(page)).toEqual(['dark', 'no-sidebar', 'theme'])
  })

  test('el colapso no se conserva en otra pestaña', async ({ browser }) => {
    const { context, page } = await openRaw(browser, ME.url)
    await page.locator('button[title="Contraer barra lateral"]').click()
    const other = await context.newPage()
    await other.goto(new URL(ME.url, BASE_URL).toString())
    expect(await classes(other)).toEqual(['dark', 'theme'])
    await context.close()
  })

  test('la restauración ocurre antes de pintar: en DOMContentLoaded y sin módulos ya está colapsada', async ({
    browser,
  }) => {
    const { context, page } = await openRaw(browser, POST_URL, {
      init:
        seed({ theme: 'light' }, { sidebar: 'collapsed', categories: '[]' }) +
        `document.addEventListener('DOMContentLoaded', () => {
           window.__dcl = {
             cls: document.querySelector('div.theme').className,
             open: document.querySelectorAll('.sidebar nav:not(.collapsed)').length,
             caretOpen: Array.from(document.querySelectorAll('.sidebar button.category svg')).filter(s => s.style.transform === '').length,
           }
         })`,
      blockModules: true,
    })
    const dcl = await page.evaluate(
      () => (window as unknown as { __dcl: { cls: string; open: number; caretOpen: number } }).__dcl,
    )
    expect(dcl.cls.split(' ').sort()).toEqual(['collapsed', 'light', 'theme'])
    expect(dcl.open).toBeGreaterThan(0) // la del post actual, encima de la lista vacía
    expect(dcl.caretOpen).toBe(dcl.open)
    await context.close()
  })
})

// ---------------------------------------------------------------------------
// 6. Almacenamiento bloqueado y valores corruptos
// ---------------------------------------------------------------------------

test.describe('robustez del almacenamiento', () => {
  test('con localStorage y sessionStorage bloqueados la página funciona con los valores por defecto', async ({
    browser,
  }) => {
    const { context, page, errors } = await openRaw(browser, POST_URL, { init: BLOCK_STORAGE })
    expect(await classes(page)).toEqual(['dark', 'theme'])
    expect(await page.evaluate(() => document.body.style.backgroundColor)).toBe('')
    const open = (await openNames(page)).length
    expect(open).toBeGreaterThan(0)

    // tema
    await page.locator('.theme-switcher').click()
    expect(await classes(page)).toEqual(['light', 'theme'])
    expect(await page.evaluate(() => document.body.style.backgroundColor)).toBe('white')
    // color
    await page.locator('button.colors').click()
    await page.locator('.color-selection', { hasText: 'Verde' }).click()
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--primary'))).toBe('#74CF74')
    expect(await page.locator('button.colors > span').textContent()).toBe('Verde')
    // categorías
    await page.locator('.sidebar .collapse-categories').click()
    expect(await openNames(page)).toEqual([])
    await page.locator('.sidebar .categories > button.category').first().click()
    expect((await openNames(page)).length).toBe(1)
    // hamburguesa
    await page.locator('button[title="Contraer barra lateral"]').click()
    expect(await classes(page)).toEqual(['collapsed', 'light', 'theme'])
    expect(errors).toEqual([])
    await context.close()
  })

  test('con solo sessionStorage bloqueado el tema guardado se aplica y la barra queda como el build', async ({
    browser,
  }) => {
    const { context, page, errors } = await openRaw(browser, POST_URL, {
      init: `
        try { localStorage.clear(); localStorage.setItem('theme', 'light') } catch {}
        Object.defineProperty(window, 'sessionStorage', { configurable: true, get() { throw new DOMException('denied', 'SecurityError') } })`,
    })
    expect(await classes(page)).toEqual(['light', 'theme'])
    expect((await openNames(page)).length).toBeGreaterThan(0)
    await page.locator('button[title="Contraer barra lateral"]').click()
    expect(await classes(page)).toEqual(['collapsed', 'light', 'theme'])
    expect(errors).toEqual([])
    await context.close()
  })

  test('valores corruptos en ambos almacenamientos: la página queda como la emite el build', async ({ browser }) => {
    const { context, page, errors } = await openRaw(browser, POST_URL, {
      init: seed(
        { theme: 'azul', primary: 'rojo;}' },
        { sidebar: 'abierta', categories: '{"no":"es lista"' },
      ),
    })
    const s = await shellState(page)
    expect(s.themeClass).toBe('theme dark')
    expect(s.bodyBackground).toBe('')
    expect(s.primaryVar).toBe('')
    expect(s.colorsLabel).toBe('Indigo')
    const reference = await openRaw(browser, POST_URL, { init: seed({}) })
    const built = await categoryRows(reference.page)
    await reference.context.close()
    expect(await categoryRows(page)).toEqual(built)
    expect(errors).toEqual([])

    // y una lista con tipos incorrectos o JSON de otro tipo
    for (const value of ['[1,2]', '"A"', 'null', '{"a":1}']) {
      await page.evaluate((v) => sessionStorage.setItem('categories', v), value)
      await page.reload()
      expect(await categoryRows(page), value).toEqual(built)
    }
    await context.close()
  })
})
