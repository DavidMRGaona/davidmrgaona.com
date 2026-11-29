import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { siteConfig } from '../config/site.ts'
import { buildSeo } from './seo-data.ts'

const site = {
  title: 'Sitio ',
  description: 'Descripción',
  siteUrl: 'https://example.test',
  siteLogo: '/logo.png',
}

describe('buildSeo', () => {
  it('página normal: título y descripción por defecto, solo WebSite', () => {
    const data = buildSeo(site, {})
    assert.equal(data.title, 'Sitio ')
    assert.equal(data.description, 'Descripción')
    assert.equal(data.ogUrl, 'https://example.test')
    assert.equal(data.image, 'https://example.test/logo.png')
    assert.equal(data.isPost, false)
    assert.equal(data.jsonLd.length, 1)
  })

  it('usa el título y la descripción de la página', () => {
    const data = buildSeo(site, { title: 'A | B', description: 'D' })
    assert.equal(data.title, 'A | B')
    assert.equal(data.description, 'D')
  })

  it('canonical: host más ruta de la página; sin ruta no hay canonical', () => {
    assert.equal(
      buildSeo(site, { path: '/blog/' }).canonical,
      'https://example.test/blog/'
    )
    assert.equal(buildSeo(site, {}).canonical, undefined)
    assert.equal(
      buildSeo(site, { post: { title: 'X', path: '/x/' } }).canonical,
      'https://example.test/x/'
    )
  })

  it('og:url es la URL propia de la página; sin ruta, la home', () => {
    assert.equal(
      buildSeo(site, { path: '/blog/' }).ogUrl,
      'https://example.test/blog/'
    )
    assert.equal(buildSeo(site, {}).ogUrl, 'https://example.test')
  })

  it('post: título sin sufijo, extracto, og:url del post y tres JSON-LD', () => {
    const data = buildSeo(site, {
      title: 'Ignorado | Sitio',
      description: 'ignorada',
      post: { title: 'Mi post', path: '/mi-post/', excerpt: 'Extracto…' },
    })
    assert.equal(data.title, 'Mi post')
    assert.equal(data.description, 'Extracto…')
    assert.equal(data.ogUrl, 'https://example.test/mi-post/')
    assert.equal(data.isPost, true)
    assert.deepEqual(
      data.jsonLd.map((item) => item['@type']),
      ['WebSite', 'BreadcrumbList', 'BlogPosting']
    )
    assert.equal(data.jsonLd[2]?.['url'], 'https://example.test')
  })

  it('post sin extracto: descripción del sitio', () => {
    const data = buildSeo(site, { post: { title: 'X', path: '/x/' } })
    assert.equal(data.description, 'Descripción')
  })
})

describe('host canónico', () => {
  it('siteConfig.siteUrl es el dominio sin www ni barra final', () => {
    assert.equal(siteConfig.siteUrl, 'https://davidmrgaona.com')
  })

  it('og:url, imagen y JSON-LD de la home usan el host canónico', () => {
    const data = buildSeo(siteConfig, { title: siteConfig.siteTitle })
    assert.equal(data.ogUrl, 'https://davidmrgaona.com')
    assert.equal(
      buildSeo(siteConfig, { path: '/' }).ogUrl,
      'https://davidmrgaona.com/'
    )
    assert.equal(data.image, 'https://davidmrgaona.com/logo.png')
    assert.ok(!JSON.stringify(data).includes('www.'))
  })
})
