/**
 * Plan 6.6: diff de `dist/` frente a `golden/gatsby/urls.json`.
 * Las URLs de tags y categorías renombradas se traducen con la tabla de
 * `public/_redirects` (origen -> destino), y `/404/` pasa a `/404.html`.
 * Uso: tsx scripts/compare-urls.ts [--dist <dir>]   (sale con 1 si hay diferencias)
 */
import fs from 'node:fs'
import path from 'node:path'
import { QA_ROOT, REFERENCE_DIR } from '../lib/env.ts'

interface UrlRow {
  url: string
  kind: 'page' | 'asset'
}

const argv = process.argv.slice(2)
const distArg = argv.indexOf('--dist')
const dist = path.resolve(distArg >= 0 ? (argv[distArg + 1] ?? '') : path.join(QA_ROOT, '..', 'dist'))
const repoRoot = path.join(QA_ROOT, '..')

const { urls } = JSON.parse(fs.readFileSync(path.join(REFERENCE_DIR, 'urls.json'), 'utf8')) as {
  urls: UrlRow[]
}

const renames = new Map<string, string>()
for (const line of fs.readFileSync(path.join(repoRoot, 'public', '_redirects'), 'utf8').split('\n')) {
  const [from, to] = line.trim().split(/\s+/)
  if (!from || from.startsWith('#') || !from.endsWith('/') || !to) continue
  renames.set(from, to)
}

const walk = (dir: string, out: string[] = []): string[] => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) walk(full, out)
    else out.push(path.relative(dist, full).split(path.sep).join('/'))
  }
  return out
}
const files = walk(dist)
const distPages = new Set(
  files
    .filter((f) => f === 'index.html' || f.endsWith('/index.html'))
    .map((f) => '/' + f.replace(/index\.html$/, '')),
)
const distFiles = new Set(files.map((f) => '/' + f))

const expectedPages = new Set<string>()
const renamed: string[] = []
for (const row of urls.filter((u) => u.kind === 'page')) {
  // Gatsby servía la 404 como /404/ y como /404.html; Astro solo emite /404.html
  if (row.url === '/404/') {
    renamed.push('/404/ -> /404.html')
    continue
  }
  const next = renames.get(row.url)
  if (next) renamed.push(`${row.url} -> ${next}`)
  expectedPages.add(next ?? row.url)
}
const notFoundRow = urls.find((u) => u.url === '/404.html')

const missingPages = [...expectedPages].filter((u) => !distPages.has(u))
// Páginas añadidas después de la migración: no existían en la referencia.
const addedPages = new Set(['/privacy/'])
const extraPages = [...distPages].filter((u) => !expectedPages.has(u) && !addedPages.has(u))
const assets = urls.filter((u) => u.kind === 'asset').map((u) => u.url)
const missingAssets = assets.filter((u) => !distFiles.has(u))
const required = ['/rss.xml', '/sitemap-index.xml', '/sitemap-0.xml', '/manifest.webmanifest', '/favicon-32x32.png', '/robots.txt']
const missingRequired = required.filter((u) => !distFiles.has(u))
const extraFiles = [...distFiles].filter(
  (f) => !f.endsWith('/index.html') && f !== '/index.html' && !f.startsWith('/_astro/') && !assets.includes(f),
)

console.log(`páginas en urls.json: ${urls.filter((u) => u.kind === 'page').length}; en dist: ${distPages.size}`)
console.log(`renombradas (12 de _redirects + /404/): ${renamed.length}`)
for (const r of renamed) console.log(`  ${r}`)
console.log(`404: urls.json ${notFoundRow ? notFoundRow.url : 'sin entrada'}; dist/404.html ${distFiles.has('/404.html') ? 'existe' : 'FALTA'}`)
console.log(`páginas que faltan en dist: ${missingPages.length}`, missingPages)
console.log(`páginas de dist que no estaban en la referencia: ${extraPages.length}`, extraPages)
console.log(`recursos de urls.json (${assets.length}) que faltan en dist: ${missingAssets.length}`, missingAssets)
console.log(`recursos exigidos que faltan: ${missingRequired.length}`, missingRequired)
console.log(`otros archivos de dist (fuera de páginas, /_astro/ y recursos de la referencia):`, extraFiles)
const bad = missingPages.length + extraPages.length + missingAssets.length + missingRequired.length
console.log(bad === 0 ? 'RESULTADO: sin diferencias salvo las renombradas' : `RESULTADO: ${bad} diferencia(s)`)
process.exit(bad === 0 ? 0 : 1)
