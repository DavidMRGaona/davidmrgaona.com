import { expectPageScreenshots } from '../lib/capture.ts'
import { test } from '../lib/fixtures.ts'
import { applyState } from '../lib/interactions.ts'
import { buildCaptureCases } from '../lib/matrix.ts'

/**
 * Dos capturas por cada combinación de la matriz (ver lib/capture.ts):
 * `-viewport` (primer viewport, elementos fijos en su sitio) y `-full`
 * (página completa con los elementos fijos ocultos).
 * Con TARGET=gatsby se generan/verifican las referencias; con TARGET=astro
 * (fase 6) se comparan contra ellas con el umbral de lib/env.ts.
 */
for (const c of buildCaptureCases()) {
  test(c.name, async ({ openPage }) => {
    const page = await openPage(c.page, { theme: c.theme, color: c.color, width: c.width })
    await applyState(page, c.state)
    await expectPageScreenshots(page, c.name)
  })
}
