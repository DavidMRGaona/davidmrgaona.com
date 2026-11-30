/**
 * Fase 10: paridad HTTP del origen con el comportamiento de producción
 * medido en el origen actual (sin CDN delante). Comprueba estado, `Location`,
 * `Content-Type`, `Cache-Control`, compresión y que `Server` no revele versión
 * para un conjunto representativo de rutas, y las 24 redirecciones de
 * `public/_redirects` (leídas con el mismo analizador que genera el nginx).
 *
 * Funciona contra el contenedor local y, más adelante, contra el despliegue real.
 *
 * Uso:
 *   tsx scripts/check-http-parity.ts <urlBase> [--reference <urlBase>] [--json]
 *     --reference  además compara cada ruta con ese otro origen y lista las diferencias
 *     --json       vuelca lo medido (estado, location, tipo, caché, compresión) como JSON
 * Sale con código 1 si hay algún fallo.
 */
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'
import { QA_ROOT } from '../lib/env.ts'
import { parseRedirects } from '../../scripts/redirects-to-nginx.ts'

const NO_CACHE = 'public,max-age=0,must-revalidate'
const IMMUTABLE = 'public,max-age=31536000,immutable'
const HTML = 'text/html; charset=UTF-8'
const TEXT = 'text/plain; charset=UTF-8'

interface Expectation {
  status: number
  /** Ruta + query esperada de `Location` (absoluta del mismo host también vale, con aviso). */
  location?: string
  contentType?: string
  cacheControl?: string
  /** true: debe llegar comprimido; false: sin comprimir; undefined: no se exige. */
  compressed?: boolean
}

interface Case extends Expectation {
  path: string
}

const staticCases: Case[] = [
  { path: '/', status: 200, contentType: HTML, cacheControl: NO_CACHE, compressed: true },
  { path: '/blog/', status: 200, contentType: HTML, cacheControl: NO_CACHE, compressed: true },
  { path: '/hello-world/', status: 200, contentType: HTML, cacheControl: NO_CACHE, compressed: true },
  { path: '/hello-world', status: 301, location: '/hello-world/' },
  { path: '/blog?x=1', status: 301, location: '/blog/?x=1' },
  { path: '/notes/que-es-un-kernel', status: 301, location: '/notes/que-es-un-kernel/' },
  { path: '/privacy/', status: 200, contentType: HTML, cacheControl: NO_CACHE, compressed: true },
  { path: '/tags/introduccion/', status: 200, contentType: HTML, cacheControl: NO_CACHE, compressed: true },
  { path: '/nope-no-existe/', status: 404, contentType: HTML, cacheControl: NO_CACHE, compressed: true },
  { path: '/nope-no-existe', status: 404, contentType: HTML, cacheControl: NO_CACHE, compressed: true },
  { path: '/icons/', status: 404, contentType: HTML, cacheControl: NO_CACHE, compressed: true },
  { path: '/404.html', status: 200, contentType: HTML, cacheControl: NO_CACHE, compressed: true },
  { path: '/rss.xml', status: 200, contentType: 'application/xml', cacheControl: NO_CACHE, compressed: true },
  { path: '/sitemap-index.xml', status: 200, contentType: 'application/xml', cacheControl: NO_CACHE },
  { path: '/sitemap-0.xml', status: 200, contentType: 'application/xml', cacheControl: NO_CACHE, compressed: true },
  { path: '/robots.txt', status: 200, contentType: TEXT, cacheControl: NO_CACHE },
  { path: '/manifest.webmanifest', status: 200, contentType: 'application/manifest+json', cacheControl: NO_CACHE, compressed: true },
  { path: '/search-index.json', status: 200, contentType: 'application/json', cacheControl: NO_CACHE, compressed: true },
  { path: '/favicon-32x32.png', status: 200, contentType: 'image/png', cacheControl: NO_CACHE, compressed: false },
  { path: '/index.html', status: 200, contentType: HTML, cacheControl: NO_CACHE, compressed: true },
  { path: '/blog/index.html', status: 200, contentType: HTML, cacheControl: NO_CACHE, compressed: true },
  { path: '/hello-world/index.html', status: 200, contentType: HTML, cacheControl: NO_CACHE, compressed: true },
  { path: '/_redirects', status: 404, contentType: HTML },
  { path: '/_headers', status: 404, contentType: HTML },
]

const argv = process.argv.slice(2)
const flag = (name: string): string | undefined => {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}
const base = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--reference')
if (!base) {
  console.error('Uso: tsx scripts/check-http-parity.ts <urlBase> [--reference <urlBase>] [--json]')
  process.exit(2)
}
const baseUrl = new URL(base)
const referenceArg = flag('--reference')
const asJson = argv.includes('--json')

interface Measured {
  status: number
  location: string | undefined
  contentType: string | undefined
  cacheControl: string | undefined
  encoding: string | undefined
  server: string | undefined
}

/** GET sin seguir redirecciones ni descomprimir: lo que ve un cliente tal cual. */
function probe(origin: URL, route: string, acceptEncoding = 'gzip, br'): Promise<{ measured: Measured; body: string }> {
  const url = new URL(route, origin)
  const client = url.protocol === 'https:' ? https : http
  return new Promise((resolve, reject) => {
    const req = client.request(
      url,
      { method: 'GET', headers: { 'accept-encoding': acceptEncoding, 'user-agent': 'http-parity-check' } },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (c: Buffer) => chunks.push(c))
        res.on('end', () => {
          const h = (name: string): string | undefined => {
            const v = res.headers[name]
            return Array.isArray(v) ? v.join(', ') : v
          }
          resolve({
            measured: {
              status: res.statusCode ?? 0,
              location: h('location'),
              contentType: h('content-type'),
              cacheControl: h('cache-control'),
              encoding: h('content-encoding'),
              server: h('server'),
            },
            body: Buffer.concat(chunks).toString('latin1'),
          })
        })
      }
    )
    req.on('error', reject)
    req.setTimeout(15000, () => req.destroy(new Error(`timeout en ${url.href}`)))
    req.end()
  })
}

const repoRoot = path.join(QA_ROOT, '..')
const redirectCases: Case[] = parseRedirects(
  fs.readFileSync(path.join(repoRoot, 'public', '_redirects'), 'utf8')
).flatMap(({ from, to }) => [
  { path: from, status: 301, location: to, cacheControl: NO_CACHE },
  { path: `${from}?a=b`, status: 301, location: `${to}?a=b`, cacheControl: NO_CACHE },
])

/** Un recurso con huella de /_astro/ sacado de la portada (sirve contra cualquier origen). */
async function astroCase(origin: URL): Promise<Case> {
  const { body } = await probe(origin, '/', 'identity')
  const asset = /\/_astro\/[A-Za-z0-9._-]+\.(?:js|css|png)/.exec(body)?.[0]
  if (!asset) throw new Error('la portada no enlaza ningún recurso de /_astro/')
  const type = asset.endsWith('.png')
    ? 'image/png'
    : asset.endsWith('.css')
      ? 'text/css; charset=UTF-8'
      : 'application/javascript; charset=UTF-8'
  return { path: asset, status: 200, contentType: type, cacheControl: IMMUTABLE }
}

interface Row {
  path: string
  measured: Measured
  problems: string[]
  warnings: string[]
}

const norm = (v: string | undefined): string | undefined => v?.toLowerCase().replace(/\s+/g, '')

function evaluate(c: Case, m: Measured, origin: URL): Row {
  const problems: string[] = []
  const warnings: string[] = []
  if (m.status !== c.status) problems.push(`estado ${m.status} (esperado ${c.status})`)
  if (c.location !== undefined) {
    if (m.location === undefined) {
      problems.push(`sin Location (esperado ${c.location})`)
    } else {
      const resolved = new URL(m.location, origin)
      const absolute = /^[a-z][a-z0-9+.-]*:/i.test(m.location) || m.location.startsWith('//')
      if (absolute && resolved.host !== origin.host) {
        problems.push(`Location apunta a otro host: ${m.location}`)
      } else if (resolved.pathname + resolved.search !== c.location) {
        problems.push(`Location ${m.location} (esperado ${c.location})`)
      } else if (absolute) {
        warnings.push(`Location absoluto (${m.location}); el origen de referencia lo da relativo`)
      }
    }
  }
  if (c.contentType !== undefined && norm(m.contentType) !== norm(c.contentType)) {
    problems.push(`Content-Type ${m.contentType ?? '(ninguno)'} (esperado ${c.contentType})`)
  }
  if (c.cacheControl !== undefined && norm(m.cacheControl) !== norm(c.cacheControl)) {
    problems.push(`Cache-Control ${m.cacheControl ?? '(ninguno)'} (esperado ${c.cacheControl})`)
  }
  const encoded = m.encoding === 'gzip' || m.encoding === 'br'
  if (c.compressed === true && !encoded) problems.push('sin compresión (se esperaba gzip o br)')
  if (c.compressed === false && m.encoding !== undefined) problems.push(`comprimido (${m.encoding}) y no debería`)
  if (m.server !== undefined && /\d+\.\d+/.test(m.server)) problems.push(`Server revela versión: ${m.server}`)
  if (m.encoding === 'br') warnings.push('brotli')
  return { path: c.path, measured: m, problems, warnings }
}

const cases = [...staticCases, ...(await Promise.all([astroCase(baseUrl)])), ...redirectCases]
const rows: Row[] = []
for (const c of cases) {
  const { measured } = await probe(baseUrl, c.path)
  rows.push(evaluate(c, measured, baseUrl))
}

const diffs: string[] = []
if (referenceArg) {
  const refUrl = new URL(referenceArg)
  for (const row of rows) {
    const { measured: r } = await probe(refUrl, row.path)
    const m = row.measured
    const pick = (x: Measured) => ({
      status: x.status,
      location: x.location && new URL(x.location, refUrl).pathname + new URL(x.location, refUrl).search,
      contentType: norm(x.contentType),
      cacheControl: x.status === 301 && !x.cacheControl ? undefined : norm(x.cacheControl),
      encoded: x.encoding !== undefined,
    })
    const a = pick(m)
    const b = pick({ ...r })
    for (const key of Object.keys(a) as Array<keyof typeof a>) {
      if (a[key] !== b[key]) diffs.push(`${row.path}: ${key} ${String(a[key])} (base) vs ${String(b[key])} (referencia)`)
    }
  }
}

if (asJson) {
  console.log(JSON.stringify(rows.map((r) => ({ path: r.path, ...r.measured })), null, 2))
} else {
  const failures = rows.filter((r) => r.problems.length > 0)
  for (const r of rows) {
    const m = r.measured
    const status = r.problems.length === 0 ? 'OK   ' : 'FALLO'
    console.log(
      `${status} ${String(m.status)} ${r.path}  [${m.contentType ?? '-'}] [${m.cacheControl ?? '-'}]` +
        `${m.encoding ? ` [${m.encoding}]` : ''}${m.location ? ` -> ${m.location}` : ''}`
    )
    for (const p of r.problems) console.log(`        ${p}`)
  }
  const warned = rows.filter((r) => r.warnings.some((w) => w !== 'brotli'))
  for (const r of warned) console.log(`AVISO ${r.path}: ${r.warnings.filter((w) => w !== 'brotli').join('; ')}`)
  console.log(`\n${rows.length} rutas contra ${baseUrl.origin}: ${rows.length - failures.length} correctas, ${failures.length} con fallos`)
  if (referenceArg) {
    console.log(`Diferencias frente a ${referenceArg}: ${diffs.length}`)
    for (const d of diffs) console.log(`  ${d}`)
  }
  process.exitCode = failures.length > 0 ? 1 : 0
}
