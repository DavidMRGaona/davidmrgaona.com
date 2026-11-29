/**
 * 0.9: lista de URLs servidas por la referencia (urls.json) con su estado HTTP,
 * y copia de favicon, iconos y manifest a golden/gatsby/static/ (para la fase 5).
 */
import fs from 'node:fs'
import path from 'node:path'
import { BASE_URL, OUT_DIR } from '../lib/env.ts'
import { writeJson } from '../lib/io.ts'
import { REF_PUBLIC } from '../lib/ref.ts'

const SKIP_DIRS = new Set(['page-data', '_gatsby', '~partytown', 'static'])

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (dir === REF_PUBLIC && SKIP_DIRS.has(entry.name)) continue
      walk(full, out)
    } else out.push(full)
  }
  return out
}

const files = walk(REF_PUBLIC).map((f) => path.relative(REF_PUBLIC, f).split(path.sep).join('/'))

const pages = files
  .filter((f) => f === 'index.html' || f.endsWith('/index.html'))
  .map((f) => '/' + f.replace(/index\.html$/, ''))
  .sort()

const others = [
  '/404.html',
  '/rss.xml',
  ...files.filter((f) => /^sitemap-.*\.xml$/.test(f)).map((f) => '/' + f),
  '/manifest.webmanifest',
  '/favicon-32x32.png',
  ...files.filter((f) => f.startsWith('icons/')).map((f) => '/' + f),
].sort()

async function status(url: string) {
  const res = await fetch(BASE_URL + url, { redirect: 'manual' })
  await res.arrayBuffer()
  return { status: res.status, location: res.headers.get('location'), contentType: res.headers.get('content-type') }
}

const rows = []
for (const url of [...pages, ...others]) {
  const exists = url === '/' || fs.existsSync(path.join(REF_PUBLIC, url.replace(/\/$/, '/index.html')))
  rows.push({ url, kind: pages.includes(url) ? 'page' : 'asset', inPublic: exists, ...(await status(url)) })
}

writeJson(path.join(OUT_DIR, 'urls.json'), {
  baseUrl: BASE_URL,
  counts: { pages: pages.length, assets: others.length, total: rows.length },
  urls: rows,
})

// estáticos para la fase 5 (no se tocan public/ ni static/ del sitio)
const staticDir = path.join(OUT_DIR, 'static')
const copy = (rel: string) => {
  const dest = path.join(staticDir, rel)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.copyFileSync(path.join(REF_PUBLIC, rel), dest)
}
copy('favicon-32x32.png')
copy('manifest.webmanifest')
for (const f of files.filter((f) => f.startsWith('icons/'))) copy(f)

console.log(`urls.json: ${pages.length} páginas + ${others.length} otros = ${rows.length}`)
