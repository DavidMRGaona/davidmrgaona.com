import path from 'node:path'
import type { Page } from '@playwright/test'
import { expect } from '@playwright/test'
import { QA_ROOT } from './env.ts'

/** Hoja que oculta (sin alterar el layout) los elementos marcados como fijos. */
export const CAPTURE_CSS = path.join(QA_ROOT, 'lib', 'capture.css')

export const FIXED_ATTR = 'data-qa-fixed'

/**
 * Marca todo elemento con position: fixed, sea cual sea su selector, para que
 * la misma lógica valga en Gatsby y en Astro. Devuelve cuántos marcó.
 */
export const markFixedElements = (page: Page): Promise<number> =>
  page.evaluate((attr) => {
    let n = 0
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      if (getComputedStyle(el).position === 'fixed') {
        el.setAttribute(attr, '')
        n++
      }
    }
    return n
  }, FIXED_ATTR)

export const unmarkFixedElements = (page: Page): Promise<void> =>
  page.evaluate((attr) => {
    document.querySelectorAll(`[${attr}]`).forEach((el) => el.removeAttribute(attr))
  }, FIXED_ATTR)

/** Nombres de las dos capturas de un caso. */
export const viewportShotName = (name: string) => `${name}-viewport.png`
export const fullShotName = (name: string) => `${name}-full.png`

/**
 * Dos capturas por caso:
 *  - {nombre}-viewport.png: el primer viewport tal cual (scroll 0, sin tocar
 *    nada): barra lateral, sidebar, cabecera y pie fijo en su posición real.
 *  - {nombre}-full.png: página completa con los elementos fijos ocultos: todo
 *    el contenido del documento visible, sin franjas tapadas por el pie.
 */
export interface ShotTolerance {
  threshold?: number
  maxDiffPixels?: number
  maxDiffPixelRatio?: number
}

export async function expectPageScreenshots(
  page: Page,
  name: string,
  tolerance: ShotTolerance = {},
  soft = false,
): Promise<void> {
  const check = soft ? expect.soft : expect
  await page.evaluate(() => window.scrollTo(0, 0))
  await check(page).toHaveScreenshot(viewportShotName(name), { fullPage: false, ...tolerance })

  const fixed = await markFixedElements(page)
  expect(fixed, 'no se encontraron elementos position: fixed que ocultar').toBeGreaterThan(0)
  try {
    await check(page).toHaveScreenshot(fullShotName(name), { fullPage: true, stylePath: CAPTURE_CSS, ...tolerance })
  } finally {
    await unmarkFixedElements(page)
  }
}
