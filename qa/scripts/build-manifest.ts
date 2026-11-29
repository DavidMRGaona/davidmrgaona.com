/**
 * 0.2 y 0.10: genera golden/manifest.json con metadatos (SHA del commit y del
 * submódulo, versiones, estado de producción) y el sha256 de cada archivo de
 * golden/gatsby/. Con --verify <dir> recalcula los hashes de un directorio
 * restaurado y los compara con el manifiesto.
 */
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { ASTRO_REFERENCE_DIR, BASE_URL, PRODUCTION_URL, QA_ROOT, REFERENCE, REFERENCE_DIR } from '../lib/env.ts'
import { writeJson } from '../lib/io.ts'
import { CLOCK_BADGE, CLOCK_DEFAULT, COLORS, PAGES, THEMES, WIDTHS, buildCaptureCases } from '../lib/matrix.ts'

const ASTRO = REFERENCE === 'astro'
const MANIFEST = path.join(QA_ROOT, 'golden', ASTRO ? 'manifest-astro.json' : 'manifest.json')
const REF_WORKTREE = process.env.REF_WORKTREE ?? path.resolve(QA_ROOT, '..', '..', 'davidmrgaona.com-gatsby-ref')

const sha256 = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')

function walk(dir: string, base = dir, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) walk(full, base, out)
    else out.push(path.relative(base, full).split(path.sep).join('/'))
  }
  return out.sort()
}

function hashes(dir: string): Record<string, string> {
  return Object.fromEntries(walk(dir).map((f) => [f, sha256(path.join(dir, f))]))
}

const run = (cmd: string, args: string[], cwd?: string) =>
  execFileSync(cmd, args, { cwd, encoding: 'utf8' }).trim()

if (process.argv[2] === '--verify') {
  const dir = path.resolve(process.argv[3])
  const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))
  const actual = ASTRO ? Object.fromEntries(Object.entries(hashes(dir)).filter(([f]) => f.endsWith('.png'))) : hashes(dir)
  const expected: Record<string, string> = manifest.files
  const names = new Set([...Object.keys(actual), ...Object.keys(expected)])
  let bad = 0
  for (const n of names) {
    if (actual[n] !== expected[n]) {
      bad++
      console.log(`DIFIERE: ${n}`)
    }
  }
  console.log(`archivos en manifest: ${Object.keys(expected).length}; en directorio: ${Object.keys(actual).length}; diferencias: ${bad}`)
  process.exit(bad ? 1 : 0)
}

async function productionReachable(): Promise<{ reachable: boolean; detail: string }> {
  try {
    const res = await fetch(PRODUCTION_URL, { signal: AbortSignal.timeout(15_000), redirect: 'manual' })
    return { reachable: true, detail: `HTTP ${res.status}` }
  } catch (e) {
    const err = e as Error & { cause?: { code?: string } }
    return { reachable: false, detail: `${err.name}: ${err.cause?.code ?? err.message}` }
  }
}

if (ASTRO) {
  // Referencia propia del sitio Astro: solo las capturas PNG de golden/astro/ (no los volcados de fases anteriores).
  const browserA = await chromium.launch()
  const chromiumA = browserA.version()
  await browserA.close()
  const pngs = Object.fromEntries(Object.entries(hashes(ASTRO_REFERENCE_DIR)).filter(([f]) => f.endsWith('.png')))
  const casesA = buildCaptureCases()
  const manifestA = {
    description: 'Referencia propia del sitio Astro (capturas PNG). Los hashes son sha256 de cada PNG bajo qa/golden/astro/.',
    reference: {
      commit: run('git', ['rev-parse', 'HEAD']),
      contentSubmodule: run('git', ['-C', path.join(QA_ROOT, '..', 'content'), 'rev-parse', 'HEAD']),
      servedAt: (process.env.BASE_URL ?? 'http://localhost:4321').replace(/\/$/, ''),
    },
    environment: {
      nodeQa: process.version,
      playwright: JSON.parse(fs.readFileSync(path.join(QA_ROOT, 'node_modules/@playwright/test/package.json'), 'utf8')).version,
      chromium: chromiumA,
      platform: `${process.platform}-${process.arch}`,
      os: run('uname', ['-sr']),
    },
    capture: { cases: casesA.length, screenshots: casesA.length * 2, note: 'Solo valen para el mismo sistema operativo y versión de Chromium.' },
    counts: { files: Object.keys(pngs).length },
    files: pngs,
  }
  writeJson(MANIFEST, manifestA)
  console.log(`manifest-astro.json: ${manifestA.counts.files} PNG`)
  process.exit(0)
}

const browser = await chromium.launch()
const chromiumVersion = browser.version()
await browser.close()
const pwVersion = JSON.parse(fs.readFileSync(path.join(QA_ROOT, 'node_modules/@playwright/test/package.json'), 'utf8')).version
const production = await productionReachable()

const files = hashes(REFERENCE_DIR)
const cases = buildCaptureCases()

const manifest = {
  description: 'Referencia dorada del sitio Gatsby (fase 0). Los hashes son sha256 de cada archivo bajo qa/golden/gatsby/.',
  reference: {
    commit: run('git', ['rev-parse', 'HEAD'], REF_WORKTREE),
    branch: 'upgrade-dependencies',
    contentSubmodule: run('git', ['-C', 'content', 'rev-parse', 'HEAD'], REF_WORKTREE),
    servedAt: BASE_URL,
  },
  environment: {
    nodeGatsbyBuild: process.env.GATSBY_NODE_VERSION ?? null,
    nodeQa: process.version,
    npm: run('npm', ['-v']),
    playwright: pwVersion,
    chromium: chromiumVersion,
    platform: `${process.platform}-${process.arch}`,
    os: run('uname', ['-sr']),
  },
  capture: {
    pages: PAGES.length,
    themes: THEMES,
    widths: [...WIDTHS],
    colors: [...COLORS],
    clocks: { default: CLOCK_DEFAULT, badge: CLOCK_BADGE },
    screenshots: cases.length * 2,
    cases: cases.length,
    screenshotKinds: ['viewport (primer viewport, elementos fijos en su sitio)', 'full (pagina completa, elementos fijos ocultos)'],
    note: 'Las capturas solo valen para el mismo sistema operativo y versión de Chromium.',
  },
  production: {
    url: PRODUCTION_URL,
    reachable: production.reachable,
    detail: production.detail,
    comparisonWithProduction: production.reachable
      ? 'ejecutada: ver golden/gatsby/production/comparison.json (scripts/compare-production.ts); redirecciones en behavior.json'
      : 'OMITIDA: producción no accesible desde este entorno (tareas 0.2 y 0.6d); pendiente',
  },
  counts: {
    files: Object.keys(files).length,
    png: Object.keys(files).filter((f) => f.endsWith('.png')).length,
    dom: Object.keys(files).filter((f) => f.startsWith('dom/')).length,
    computed: Object.keys(files).filter((f) => f.startsWith('computed/')).length,
  },
  fixtures: { excerpts: 'qa/golden/excerpts.json', dates: 'qa/golden/dates.json' },
  files,
}
writeJson(MANIFEST, manifest)
console.log(`manifest.json: ${manifest.counts.files} archivos (${manifest.counts.png} PNG)`)
