/**
 * Plan 6.10 (parte local): valida `public/_redirects` sin servidor Netlify.
 *  - sintaxis: `origen destino 301`, con y sin barra final (24 reglas = 12 x 2)
 *  - cada destino existe en `dist/` y ningún origen existe como página
 *  - sin cadenas ni bucles (ningún destino es origen)
 *  - las reglas cubren exactamente las URLs de tags y categorías de
 *    `golden/gatsby/urls.json` que ya no existen en `dist/`, con el destino
 *    calculado por el `slugify` nuevo a partir del nombre original
 *  - comprueba que `astro preview` no aplica las reglas (sondeo HTTP)
 * La prueba real (301 y destino 200) corresponde al deploy preview (fase 7).
 * Uso: tsx scripts/check-redirects.ts [--preview http://localhost:4321]
 */
import fs from 'node:fs'
import path from 'node:path'
import { QA_ROOT, REFERENCE_DIR } from '../lib/env.ts'

const repoRoot = path.join(QA_ROOT, '..')
const dist = path.join(repoRoot, 'dist')
const argv = process.argv.slice(2)
const previewArg = argv.indexOf('--preview')
const preview = previewArg >= 0 ? argv[previewArg + 1] : 'http://localhost:4321'

let failures = 0
const fail = (msg: string) => {
  failures++
  console.log(`FALLO: ${msg}`)
}

interface Rule {
  line: number
  from: string
  to: string
  status: string
}
const rules: Rule[] = []
fs.readFileSync(path.join(repoRoot, 'public', '_redirects'), 'utf8')
  .split('\n')
  .forEach((raw, i) => {
    const line = raw.trim()
    if (line === '' || line.startsWith('#')) return
    const parts = line.split(/\s+/)
    if (parts.length !== 3) return fail(`línea ${i + 1}: se esperaban 3 campos: ${line}`)
    const [from, to, status] = parts as [string, string, string]
    if (!from.startsWith('/') || !to.startsWith('/')) fail(`línea ${i + 1}: rutas no absolutas`)
    if (status !== '301') fail(`línea ${i + 1}: estado ${status} (se esperaba 301)`)
    if (/[*:?]/.test(from + to)) fail(`línea ${i + 1}: comodines o marcadores no previstos`)
    rules.push({ line: i + 1, from, to, status })
  })

console.log(`reglas: ${rules.length} (esperadas 24)`)
if (rules.length !== 24) fail(`número de reglas ${rules.length}`)

const exists = (url: string): boolean => {
  const clean = url.replace(/^\//, '')
  const asDir = path.join(dist, clean, 'index.html')
  const asFile = path.join(dist, clean)
  return fs.existsSync(asDir) || (!url.endsWith('/') && fs.existsSync(asFile) && fs.statSync(asFile).isFile())
}

const origins = new Set(rules.map((r) => r.from))
for (const r of rules) {
  if (!exists(r.to)) fail(`línea ${r.line}: el destino ${r.to} no existe en dist/`)
  if (exists(r.from)) fail(`línea ${r.line}: el origen ${r.from} existe como página en dist/`)
  if (origins.has(r.to)) fail(`línea ${r.line}: cadena, el destino ${r.to} es origen de otra regla`)
  if (r.from === r.to) fail(`línea ${r.line}: bucle`)
  if (!r.to.endsWith('/')) fail(`línea ${r.line}: el destino ${r.to} no acaba en barra`)
  const pair = r.from.endsWith('/') ? r.from.slice(0, -1) : r.from + '/'
  if (!origins.has(pair)) fail(`línea ${r.line}: falta la forma con/sin barra de ${r.from}`)
  const twin = rules.find((o) => o.from === pair)
  if (twin && twin.to !== r.to) fail(`línea ${r.line}: las dos formas de ${r.from} van a destinos distintos`)
}
const dupes = rules.filter((r, i) => rules.findIndex((o) => o.from === r.from) !== i)
if (dupes.length) fail(`orígenes duplicados: ${dupes.map((d) => d.from).join(', ')}`)

// Cobertura: URLs de tags/categorías de la referencia que ya no existen
const slug = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
const { urls } = JSON.parse(fs.readFileSync(path.join(REFERENCE_DIR, 'urls.json'), 'utf8')) as {
  urls: { url: string; kind: string }[]
}
const lost = urls
  .filter((u) => u.kind === 'page' && /^\/(tags|categories)\/[^/]+\/$/.test(u.url) && !exists(u.url))
  .map((u) => u.url)
const covered = new Set(rules.filter((r) => r.from.endsWith('/')).map((r) => r.from))
const uncovered = lost.filter((u) => !covered.has(u))
const spurious = [...covered].filter((u) => !lost.includes(u))
console.log(`URLs de tags/categorías de la referencia que ya no existen en dist/: ${lost.length}`)
if (uncovered.length) fail(`sin redirección: ${uncovered.join(', ')}`)
if (spurious.length) fail(`reglas cuyo origen no estaba en la referencia: ${spurious.join(', ')}`)

// Coherencia de cada regla: mismo tipo y slug de destino estable bajo slugify
for (const r of rules.filter((x) => x.from.endsWith('/'))) {
  const kind = r.to.split('/')[1]
  const dest = r.to.split('/')[2] as string
  if (slug(dest) !== dest) fail(`${r.to}: el slug de destino no es estable bajo slugify`)
  if (kind !== r.from.split('/')[1]) fail(`${r.from} -> ${r.to}: cambia de tipo (tags/categories)`)
}

// Sondeo: astro preview no aplica _redirects (sintaxis de Netlify)
const probes = ['/tags/introducci-n/', '/tags/introducci-n', '/categories/programaci-n/']
for (const p of probes) {
  try {
    const res = await fetch(preview + p, { redirect: 'manual' })
    console.log(`sondeo ${preview}${p}: HTTP ${res.status} ${res.headers.get('location') ? 'Location ' + res.headers.get('location') : '(sin Location)'}`)
    if (res.status === 301) console.log('  aviso: el servidor de vista previa sí aplica la redirección')
  } catch {
    console.log(`sondeo ${p}: sin servidor de vista previa en ${preview}`)
  }
}

console.log(failures === 0 ? 'RESULTADO: _redirects válido en local' : `RESULTADO: ${failures} fallo(s)`)
process.exit(failures === 0 ? 0 : 1)
