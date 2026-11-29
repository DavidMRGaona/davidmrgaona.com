import type { Page } from '@playwright/test'
import type { StateId } from './matrix.ts'

const settle = (page: Page) =>
  page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))

/** Aplica la interacción de un estado y espera a que el DOM se asiente. */
export async function applyState(page: Page, state: StateId): Promise<void> {
  switch (state) {
    case 'default':
      return
    case 'sidebar-collapsed':
      await page.locator('button[title="Contraer barra lateral"]').click()
      break
    case 'categories-open': {
      const buttons = page.locator('.sidebar .categories > button.category')
      const count = await buttons.count()
      for (let i = 0; i < count; i++) {
        const nav = page.locator('.sidebar .categories > nav').nth(i)
        if (((await nav.getAttribute('class')) ?? '').includes('collapsed')) await buttons.nth(i).click()
      }
      break
    }
    case 'categories-closed':
      await page.locator('.sidebar .collapse-categories').click()
      break
    case 'colors-open':
      await page.locator('button.colors').click()
      break
    case 'theme-toggled':
      await page.locator('.theme-switcher').click()
      break
  }
  await settle(page)
}
