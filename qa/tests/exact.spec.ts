import { expectPageScreenshots } from '../lib/capture.ts'
import { test } from '../lib/fixtures.ts'
import { applyState } from '../lib/interactions.ts'
import { buildCaptureCases } from '../lib/matrix.ts'

/**
 * Misma matriz que `capture.spec.ts`, pero con tolerancia cero (`threshold 0`,
 * `maxDiffPixels 0`) y comprobaciones blandas: informa de todas las capturas
 * que no son idénticas píxel a píxel, sin tocar la configuración del arnés.
 * Uso: TARGET=astro npx playwright test tests/exact.spec.ts
 */
for (const c of buildCaptureCases()) {
  test(c.name, async ({ openPage }) => {
    const page = await openPage(c.page, { theme: c.theme, color: c.color, width: c.width })
    await applyState(page, c.state)
    await expectPageScreenshots(page, c.name, { threshold: 0, maxDiffPixels: 0 }, true)
  })
}
