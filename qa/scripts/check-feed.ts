/**
 * Plan 6.9: el feed de `dist/rss.xml` está bien formado, tiene los ítems
 * esperados y su `content:encoded` equivale al HTML del cuerpo de cada post
 * (`dist/<slug>/index.html`, contenedor `div.container` con `id` igual a la URL).
 * Comparación por DOM canónico (atributos ordenados, espacios colapsados).
 * También lo compara con el feed de Gatsby (referencia, sin los `id` de las cabeceras).
 * Uso: tsx scripts/check-feed.ts [--items 7]
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { QA_ROOT } from '../lib/env.ts'
import { REF_PUBLIC } from '../lib/ref.ts'

const argv = process.argv.slice(2)
const itemsArg = argv.indexOf('--items')
const expectedItems = itemsArg >= 0 ? Number(argv[itemsArg + 1]) : 7
const dist = path.join(QA_ROOT, '..', 'dist')
const feedXml = fs.readFileSync(path.join(dist, 'rss.xml'), 'utf8')
const gatsbyXml = fs.readFileSync(path.join(REF_PUBLIC, 'rss.xml'), 'utf8')

interface FeedItem {
  title: string
  link: string
  guid: string
  guidPermaLink: string | null
  pubDate: string
  author: string
  description: string
  content: string
}
interface ParsedFeed {
  error: string | null
  channel: { title: string; link: string; description: string }
  /** `href` y `rel` del `atom:link` del canal (vacíos si no existe). */
  selfLink: { href: string; rel: string }
  items: FeedItem[]
}

const browser = await chromium.launch()
const page = await browser.newPage()
await page.goto('about:blank')
await page.evaluate('globalThis.__name = (fn) => fn')

const parseFeed = (xml: string): Promise<ParsedFeed> =>
  page.evaluate((source) => {
    const doc = new DOMParser().parseFromString(source, 'application/xml')
    const err = doc.querySelector('parsererror')
    const text = (el: Element, tag: string): string => el.getElementsByTagName(tag)[0]?.textContent ?? ''
    const channel = doc.getElementsByTagName('channel')[0]
    const atom = channel?.getElementsByTagNameNS('http://www.w3.org/2005/Atom', 'link')[0]
    return {
      error: err ? (err.textContent ?? 'error') : null,
      selfLink: { href: atom?.getAttribute('href') ?? '', rel: atom?.getAttribute('rel') ?? '' },
      channel: channel
        ? { title: text(channel, 'title'), link: text(channel, 'link'), description: text(channel, 'description') }
        : { title: '', link: '', description: '' },
      items: Array.from(doc.getElementsByTagName('item')).map((item) => ({
        title: text(item, 'title'),
        link: text(item, 'link'),
        guid: text(item, 'guid'),
        guidPermaLink: item.getElementsByTagName('guid')[0]?.getAttribute('isPermaLink') ?? null,
        pubDate: text(item, 'pubDate'),
        author: text(item, 'author'),
        description: text(item, 'description'),
        content: text(item, 'content:encoded'),
      })),
    }
  }, xml)

/** DOM canónico de un fragmento HTML (opcionalmente sin `id` de cabeceras). */
const canon = (html: string, dropHeadingIds: boolean): Promise<string> =>
  page.evaluate(
    ({ source, drop }) => {
      const tpl = document.createElement('template')
      tpl.innerHTML = source
      const out: string[] = []
      const visit = (node: Node, depth: number): void => {
        if (node.nodeType === Node.TEXT_NODE) {
          const t = (node.textContent ?? '').replace(/\s+/g, ' ')
          if (t.trim() !== '') out.push(`${'  '.repeat(depth)}"${t.trim()}"`)
          return
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return
        const el = node as Element
        const tag = el.tagName.toLowerCase()
        const attrs = Array.from(el.attributes)
          .filter((a) => !(drop && /^h[1-6]$/.test(tag) && a.name === 'id'))
          .map((a) => [a.name, a.value] as const)
          .sort((a, b) => (a[0] < b[0] ? -1 : 1))
          .map(([n, v]) => ` ${n}="${v}"`)
          .join('')
        out.push(`${'  '.repeat(depth)}<${tag}${attrs}>`)
        el.childNodes.forEach((c) => visit(c, depth + 1))
      }
      tpl.content.childNodes.forEach((c) => visit(c, 0))
      return out.join('\n')
    },
    { source: html, drop: dropHeadingIds },
  )

/** Cuerpo del post en la página de `dist/`: `div.container` cuyo id es la URL. */
const pageBody = (html: string, slug: string): Promise<string> =>
  page.evaluate(
    ({ source, id }) => {
      const doc = new DOMParser().parseFromString(source, 'text/html')
      const el = Array.from(doc.querySelectorAll('div.container')).find((d) => d.id === id)
      if (!el) return '<<sin cuerpo>>'
      // Fase 9: las páginas llevan anclas, estilo en las cabeceras, bloques
      // `.gatsby-highlight` y `language-text` en el código en línea; el feed, no
      // (ver src/lib/markdown.ts). Se lleva el cuerpo a la forma simple antes de comparar.
      el.querySelectorAll('a.anchor').forEach((a) => a.remove())
      el.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach((h) => h.removeAttribute('style'))
      el.querySelectorAll('div.gatsby-highlight').forEach((box) => {
        const pre = box.querySelector('pre')
        const code = pre?.querySelector('code')
        if (!pre || !code) return
        const lang = box.getAttribute('data-language') ?? 'text'
        const simple = document.createElement('pre')
        const inner = document.createElement('code')
        inner.className = `language-${lang}`
        inner.textContent = (code.textContent ?? '') + '\n'
        simple.appendChild(inner)
        box.replaceWith(simple)
      })
      el.querySelectorAll('code.language-text').forEach((c) => {
        c.removeAttribute('class')
      })
      return el.innerHTML
    },
    { source: html, id: `/${slug}/` },
  )

const feed = await parseFeed(feedXml)
const gatsby = await parseFeed(gatsbyXml)
let failures = 0
const fail = (msg: string) => {
  failures++
  console.log(`FALLO: ${msg}`)
}

console.log(`bien formado (DOMParser application/xml): ${feed.error === null ? 'sí' : 'NO: ' + feed.error}`)
if (feed.error) failures++
console.log(`canal: "${feed.channel.title}" | ${feed.channel.link} | "${feed.channel.description}"`)
console.log(`ítems: ${feed.items.length} (esperados ${expectedItems}); Gatsby: ${gatsby.items.length}`)
const expectedSelf = new URL('rss.xml', feed.channel.link).href
console.log(`atom:link rel=self: ${feed.selfLink.href || '(ausente)'} (rel=${feed.selfLink.rel || '-'})`)
if (feed.selfLink.rel !== 'self' || feed.selfLink.href !== expectedSelf) fail(`atom:link rel=self distinto de ${expectedSelf}`)
if (feed.items.length !== expectedItems) fail(`número de ítems ${feed.items.length}`)

const gatsbyBySlug = new Map(gatsby.items.map((i) => [new URL(i.link).pathname, i]))
for (const item of feed.items) {
  const pathname = new URL(item.link).pathname
  const slug = pathname.replace(/^\/|\/$/g, '')
  const file = path.join(dist, slug, 'index.html')
  const label = slug
  if (!fs.existsSync(file)) {
    fail(`${label}: no existe ${file}`)
    continue
  }
  const body = await canon(await pageBody(fs.readFileSync(file, 'utf8'), slug), false)
  const encoded = await canon(item.content, false)
  const sameAsPage = body === encoded && body !== '' && body !== '"<<sin cuerpo>>"'
  const ref = gatsbyBySlug.get(pathname)
  const sameAsGatsby = ref
    ? (await canon(ref.content, true)) === (await canon(item.content, true))
    : false
  const sameMeta = ref
    ? ref.title === item.title && ref.description === item.description && ref.pubDate === item.pubDate
    : false
  console.log(
    `${label}: content:encoded = HTML de la página: ${sameAsPage ? 'sí' : 'NO'}; = feed de Gatsby (sin id de cabeceras): ${sameAsGatsby ? 'sí' : 'NO'}; título/descripción/fecha = Gatsby: ${sameMeta ? 'sí' : 'NO'}; author: ${item.author || '(vacío)'}; guid isPermaLink=${item.guidPermaLink}`,
  )
  if (!sameAsPage) fail(`${label}: content:encoded distinto del HTML de la página`)
  if (!sameAsGatsby) fail(`${label}: content:encoded distinto del de Gatsby`)
  if (!sameMeta) fail(`${label}: metadatos distintos de Gatsby`)
}
const missing = gatsby.items.filter((g) => !feed.items.some((i) => new URL(i.link).pathname === new URL(g.link).pathname))
if (missing.length) fail(`ítems de Gatsby ausentes: ${missing.map((m) => m.link).join(', ')}`)

await browser.close()
console.log(failures === 0 ? 'RESULTADO: feed correcto' : `RESULTADO: ${failures} fallo(s)`)
process.exit(failures === 0 ? 0 : 1)
