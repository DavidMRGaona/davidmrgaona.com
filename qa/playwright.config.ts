import path from 'node:path'
import { defineConfig } from '@playwright/test'
import { BASE_URL, OUT_DIR, QA_ROOT, SCREENSHOT_TOLERANCE, SNAPSHOT_DIR } from './lib/env.ts'

export default defineConfig({
  testDir: path.join(QA_ROOT, 'tests'),
  outputDir: path.join(QA_ROOT, 'test-results'),
  // {arg}{ext}: el nombre de la captura ya incluye página, tema, color, ancho y estado
  snapshotPathTemplate: `${SNAPSHOT_DIR}/{arg}{ext}`,
  fullyParallel: true,
  workers: Number(process.env.WORKERS ?? 4),
  retries: 0,
  timeout: 90_000,
  reporter: [['list']],
  metadata: { outDir: OUT_DIR },
  expect: {
    toHaveScreenshot: {
      ...SCREENSHOT_TOLERANCE,
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
    },
  },
  use: {
    baseURL: BASE_URL,
    serviceWorkers: 'block',
  },
})
