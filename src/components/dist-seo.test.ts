import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { siteConfig } from '../config/site.ts'

const dist = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../dist'
)

function pages(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return pages(full)
    return entry.name === 'index.html' ? [full] : []
  })
}

const attr = (html: string, tag: RegExp): string | undefined =>
  tag.exec(html)?.[1]

// Recorre las páginas de `dist/` (requiere `npm run build` previo).
describe('canonical y og:url en dist', { skip: !fs.existsSync(dist) }, () => {
  it('cada página usa su propia URL, con host canónico y barra final', () => {
    const files = pages(dist)
    assert.ok(files.length >= 48, `solo ${files.length} páginas`)
    for (const file of files) {
      const html = fs.readFileSync(file, 'utf8')
      const route = `/${path.relative(dist, path.dirname(file)).split(path.sep).join('/')}/`
      const url = `${siteConfig.siteUrl}${route === '//' ? '/' : route}`
      const canonical = attr(html, /<link rel="canonical" href="([^"]*)"/)
      const ogUrl = attr(html, /<meta property="og:url" content="([^"]*)"/)
      assert.equal(canonical, url, `canonical de ${route}`)
      assert.equal(ogUrl, url, `og:url de ${route}`)
    }
  })

  it('ninguna página lleva <meta name="image"> y todas conservan og:image', () => {
    for (const file of [...pages(dist), path.join(dist, '404.html')]) {
      const html = fs.readFileSync(file, 'utf8')
      assert.ok(!html.includes('<meta name="image"'), file)
      assert.ok(html.includes('<meta property="og:image"'), file)
      assert.ok(html.includes('<meta name="twitter:image"'), file)
    }
  })

  it('la 404 no lleva canonical', () => {
    const html = fs.readFileSync(path.join(dist, '404.html'), 'utf8')
    assert.ok(!html.includes('rel="canonical"'))
  })

  it('cada página tiene exactamente un script de analítica con sus atributos', () => {
    const { scriptUrl, websiteId, domain } = siteConfig.analytics
    const tag = `<script defer src="${scriptUrl}" data-website-id="${websiteId}" data-domains="${domain}" data-do-not-track="true" data-exclude-search="true"></script>`
    const files = [...pages(dist), path.join(dist, '404.html')]
    assert.ok(files.length >= 49, `solo ${files.length} páginas`)
    for (const file of files) {
      const html = fs.readFileSync(file, 'utf8')
      const scripts =
        html.match(/<script\b[^>]*\bdata-website-id=[^>]*>/g) ?? []
      assert.deepEqual(scripts, [tag.replace('></script>', '>')], file)
      assert.equal(html.split(scriptUrl).length - 1, 1, file)
      const head = html.slice(0, html.indexOf('</head>'))
      assert.ok(head.includes(scriptUrl), `${file}: fuera de <head>`)
    }
  })
})
