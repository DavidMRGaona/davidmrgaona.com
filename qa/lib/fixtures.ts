import { test as base, expect, type Page } from '@playwright/test'
import { BASE_URL } from './env.ts'
import { DEFAULT_WIDTH, VIEWPORT_HEIGHT, targetUrl, type ColorId, type PageDef, type Theme } from './matrix.ts'
import { contextOptions, fixClock, installNetworkRules, seedStorage, waitForHydration } from './setup.ts'

export interface OpenOptions {
  theme: Theme | null
  color?: ColorId
  width?: number
  /** Si se indica, sustituye al reloj de la página. */
  clock?: string
}

interface Fixtures {
  /** Abre una página de la matriz en un contexto determinista nuevo. */
  openPage: (def: PageDef, opts: OpenOptions) => Promise<Page>
}

export const test = base.extend<Fixtures>({
  openPage: async ({ browser }, use) => {
    const contexts: Array<{ close: () => Promise<void> }> = []
    await use(async (def, opts) => {
      const context = await browser.newContext({
        ...contextOptions(opts.width ?? DEFAULT_WIDTH, VIEWPORT_HEIGHT),
      })
      contexts.push(context)
      await installNetworkRules(context)
      await seedStorage(context, opts.theme, opts.color ?? 'none')
      const page = await context.newPage()
      await fixClock(page, opts.clock ?? def.clock)
      const response = await page.goto(new URL(targetUrl(def), BASE_URL).toString(), { waitUntil: 'load' })
      const expected = def.status ?? 200
      expect(response?.status(), `estado HTTP de ${targetUrl(def)}`).toBe(expected)
      await waitForHydration(page, def)
      return page
    })
    for (const c of contexts) await c.close()
  },
})

export { expect }
