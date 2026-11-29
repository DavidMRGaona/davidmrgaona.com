import fs from 'node:fs'
import type { BrowserContext, Page } from '@playwright/test'
import { FONTS_HAR } from './env.ts'
import {
  BLOCKED_HOSTS,
  GITHUB_REPOS,
  GITHUB_USER,
  colorValue,
  type ColorId,
  type PageDef,
  type Theme,
} from './matrix.ts'

export const FONTS_URL = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//

/** Opciones de contexto comunes a todas las capturas. */
export const contextOptions = (width: number, height: number) => ({
  viewport: { width, height },
  deviceScaleFactor: 1,
  colorScheme: 'light' as const,
  reducedMotion: 'reduce' as const,
  locale: 'en-US',
  timezoneId: 'UTC',
})

/** Terceros bloqueados, fuentes desde HAR y API de GitHub fija. */
export async function installNetworkRules(context: BrowserContext): Promise<void> {
  for (const pattern of BLOCKED_HOSTS) {
    await context.route(pattern, (route) => route.abort())
  }

  const json = (body: unknown) => ({
    status: 200,
    contentType: 'application/json; charset=utf-8',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify(body),
  })
  await context.route('https://api.github.com/users/davidmrgaona', (route) => route.fulfill(json(GITHUB_USER)))
  await context.route('https://api.github.com/users/davidmrgaona/repos?per_page=100', (route) =>
    route.fulfill(json(GITHUB_REPOS)),
  )

  if (!fs.existsSync(FONTS_HAR)) {
    throw new Error(`Falta el HAR de fuentes (${FONTS_HAR}). Ejecuta: npm run golden:fonts`)
  }
  await context.routeFromHAR(FONTS_HAR, { url: FONTS_URL, notFound: 'abort', update: false })
}

/** Estado inicial de localStorage, antes de cualquier script de la página. */
export async function seedStorage(context: BrowserContext, theme: Theme | null, color: ColorId): Promise<void> {
  const primary = colorValue(color)
  await context.addInitScript(
    ({ theme, primary }) => {
      try {
        // solo en la primera carga de la pestaña: las recargas conservan lo guardado por el sitio
        if (sessionStorage.getItem('__qa_seeded')) return
        sessionStorage.setItem('__qa_seeded', '1')
        localStorage.clear()
        if (theme) localStorage.setItem('theme', theme)
        if (primary) localStorage.setItem('primary', primary)
      } catch {
        /* sin almacenamiento */
      }
    },
    { theme, primary },
  )
}

/**
 * Espera a la hidratación (el sitio de referencia pinta todo en cliente) y a
 * las fuentes e imágenes.
 */
export async function waitForHydration(page: Page, def: PageDef): Promise<void> {
  await page.locator('div.theme').first().waitFor({ state: 'visible', timeout: 30_000 })

  switch (def.hydration) {
    case 'home':
      await page.getByText(/1[.,]234 Seguidores en Github/).waitFor({ timeout: 15_000 })
      break
    case 'projects':
      await page.locator('.stars img').first().waitFor({ timeout: 15_000 })
      break
    case 'post':
      await page.locator('section#comments').waitFor({ timeout: 15_000 })
      // el desplegable de categorías del post se abre en un efecto posterior
      await page.locator('.sidebar nav:not(.collapsed)').first().waitFor({ state: 'attached', timeout: 15_000 })
      break
    case 'search':
      await page.locator('#search').waitFor({ timeout: 15_000 })
      await page.waitForFunction(
        (q) => (document.querySelector('#search') as HTMLInputElement | null)?.value === q,
        def.searchQuery ?? '',
      )
      break
    default:
      break
  }

  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(
      Array.from(document.images).map((img) =>
        img.complete ? Promise.resolve() : new Promise<void>((r) => { img.onload = img.onerror = () => r() }),
      ),
    )
  })
  // un último ciclo de pintado para que React asiente el DOM
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
}

/** Reloj fijo (afecta a Date, no a los temporizadores) antes de navegar. */
export async function fixClock(page: Page, iso: string): Promise<void> {
  await page.clock.setFixedTime(new Date(iso))
}
