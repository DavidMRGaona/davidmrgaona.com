/**
 * Diff de DOM normalizado (plan 6.4): compara `div.theme` de las páginas de
 * `dist/` con los volcados de la referencia (`golden/gatsby/dom/{pagina}__{tema}.html`).
 *
 * Normalización: se eliminan `script`, `style`, `noscript` y comentarios; se
 * quitan los atributos `data-*` y el `id` de las cabeceras; los atributos se
 * ordenan; `style` se canoniza con el CSSOM; los `src` de imágenes de la
 * interfaz (`data:` o `/_astro/...`) pasan a `ASSET`; se ignora el `?v=` de los
 * `href`; los espacios se colapsan y los nodos de solo espacios entre bloques
 * se descartan. En la referencia, los enlaces `/tags/<slug-antiguo>/` se
 * traducen a la URL nueva (`slugify` corregido) a partir del texto del enlace.
 *
 * Opciones:
 *   --dist <dir>       salida de `astro build` (por defecto ../dist)
 *   --ref <dir>        volcados de la referencia (por defecto golden/gatsby/dom)
 *   --theme dark|light|both (por defecto dark)
 *   --rendered <dir>   en lugar de `dist/`, compara el DOM renderizado en
 *                      navegador (volcados de `tests/dom.spec.ts` con
 *                      TARGET=astro: `{pagina}__{tema}.html`), con el reloj, las
 *                      respuestas simuladas y el almacenamiento del arnés. Incluye
 *                      las páginas de búsqueda y no necesita --ignore-client
 *   --ignore-client    neutraliza lo que calcula el cliente (fase 4): badge
 *                      "¡Nuevo!", seguidores de GitHub, estrellas, comentarios
 *   --quiet            solo el resumen
 *   <ids...>           páginas de la matriz (por defecto: todas las que tienen
 *                      volcado salvo las de búsqueda)
 *
 * Uso: tsx scripts/compare-dom.ts [opciones] [ids...]
 * Sale con código 1 si hay diferencias.
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { PAGES, type PageDef } from '../lib/matrix.ts'
import { QA_ROOT, REFERENCE_DIR } from '../lib/env.ts'

interface Options {
  dist: string
  rendered: string | null
  ref: string
  theme: string
  ignoreClient: boolean
  quiet: boolean
  ids: string[]
}

function parseArgs(argv: string[]): Options {
  const options: Options = {
    dist: path.resolve(QA_ROOT, '..', 'dist'),
    rendered: null,
    ref: path.join(REFERENCE_DIR, 'dom'),
    theme: 'dark',
    ignoreClient: false,
    quiet: false,
    ids: [],
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string
    if (arg === '--dist') options.dist = path.resolve(argv[++i] ?? '')
    else if (arg === '--rendered') options.rendered = path.resolve(argv[++i] ?? '')
    else if (arg === '--ref') options.ref = path.resolve(argv[++i] ?? '')
    else if (arg === '--theme') options.theme = argv[++i] ?? 'dark'
    else if (arg === '--ignore-client') options.ignoreClient = true
    else if (arg === '--quiet') options.quiet = true
    else options.ids.push(arg)
  }
  return options
}

function distFile(dist: string, page: PageDef): string {
  if (page.id === 'notfound') return path.join(dist, '404.html')
  const url = page.astroUrl ?? page.url
  return path.join(dist, url, 'index.html')
}

interface NormalizeArgs {
  html: string
  translateTags: boolean
  ignoreClient: boolean
}

/**
 * Se ejecuta en el navegador sobre un documento inerte (`DOMParser`: los
 * scripts del HTML no se ejecutan). Debe ser autocontenida.
 */
function normalizeInPage(args: NormalizeArgs): string[] {
  // Mismo algoritmo que `src/lib/slugify.ts` (el arnés es independiente).
  const slug = (value: string): string =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  const document = new DOMParser().parseFromString(args.html, 'text/html')
  const BLOCK = new Set(
    'address article aside blockquote body dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr li main menu nav ol p pre section summary table tbody td tfoot th thead tr ul br'.split(
      ' ',
    ),
  )
  const SKIP = new Set(['script', 'style', 'noscript'])
  const lines: string[] = []

  const root = document.querySelector('div.theme')
  if (!root) return ['<<sin div.theme>>']

  const attrsOf = (el: Element): string => {
    const tag = el.tagName.toLowerCase()
    const out: [string, string][] = []
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name
      let value = attr.value
      if (name.startsWith('data-')) continue
      if (/^h[1-6]$/.test(tag) && name === 'id') continue
      if (name === 'style') {
        value = (el as HTMLElement).style.cssText
      } else if (name === 'src' && tag === 'img') {
        if (value.startsWith('data:') || value.startsWith('/_astro/') || value.startsWith('/static/')) value = 'ASSET'
      } else if (name === 'href') {
        value = value.replace(/\?v=[^#]*/, '')
        if (args.translateTags && tag === 'a' && /^\/tags\/[^/]*\/?$/.test(value)) {
          value = `/tags/${slug(el.textContent ?? '')}/`
        }
      } else if (name === 'class') {
        if (args.ignoreClient && tag === 'a' && /(^|\s)post(\s|$)/.test(value)) {
          value = value.split(/\s+/).filter((c) => c !== 'new').join(' ')
        }
        value = value.replace(/\s+/g, ' ')
      }
      out.push([name, value])
    }
    out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    return out.map(([n, v]) => ` ${n}="${v}"`).join('')
  }

  /** Hijos significativos: sin comentarios, texto fusionado y espacios entre bloques descartados. */
  const childrenOf = (el: Element): (Element | string)[] => {
    const raw: (Element | string)[] = []
    for (const node of Array.from(el.childNodes)) {
      if (node.nodeType === Node.COMMENT_NODE) continue
      if (node.nodeType === Node.TEXT_NODE) {
        const text = (node.textContent ?? '').replace(/\s+/g, ' ')
        const last = raw[raw.length - 1]
        if (typeof last === 'string') raw[raw.length - 1] = (last + text).replace(/\s+/g, ' ')
        else raw.push(text)
        continue
      }
      if (node.nodeType === Node.ELEMENT_NODE) {
        const child = node as Element
        if (SKIP.has(child.tagName.toLowerCase())) continue
        raw.push(child)
      }
    }
    const isBlock = (n: Element | string | undefined): boolean =>
      n === undefined || (typeof n !== 'string' && BLOCK.has(n.tagName.toLowerCase()))
    const kept: (Element | string)[] = []
    raw.forEach((n, i) => {
      if (typeof n === 'string') {
        if (n.trim() === '') {
          if (isBlock(raw[i - 1]) || isBlock(raw[i + 1])) return
        }
      }
      kept.push(n)
    })
    if (BLOCK.has(el.tagName.toLowerCase())) {
      const first = kept[0]
      if (typeof first === 'string') kept[0] = first.replace(/^ /, '')
      const lastIdx = kept.length - 1
      const last = kept[lastIdx]
      if (typeof last === 'string') kept[lastIdx] = last.replace(/ $/, '')
      return kept.filter((n) => n !== '')
    }
    return kept
  }

  const visit = (el: Element, depth: number): void => {
    const pad = '  '.repeat(depth)
    const tag = el.tagName.toLowerCase()
    lines.push(`${pad}<${tag}${attrsOf(el)}>`)

    // Lo que calcula el cliente (fase 4): se vacía el contenido.
    if (args.ignoreClient) {
      const cls = el.getAttribute('class') ?? ''
      if (tag === 'span' && /(^|\s)new-badge(\s|$)/.test(cls)) return
      if (tag === 'div' && cls === 'stars') return
      if (tag === 'a' && /(^|\s)icon-button(\s|$)/.test(cls)) {
        for (const child of childrenOf(el)) {
          if (typeof child === 'string') lines.push(`${pad}  "<seguidores>"`)
          else visit(child, depth + 1)
        }
        return
      }
      if (tag === 'div' && el.parentElement?.id === 'comments') return
    }

    for (const child of childrenOf(el)) {
      if (typeof child === 'string') lines.push(`${pad}  "${child}"`)
      else visit(child, depth + 1)
    }
  }

  visit(root, 0)
  return lines
}

/** Diff por LCS; devuelve hunks con contexto mínimo. */
function diffLines(a: string[], b: string[]): { removed: string[]; added: string[]; at: number }[] {
  const n = a.length
  const m = b.length
  const lcs: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i]![j] = a[i] === b[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!)
    }
  }
  const hunks: { removed: string[]; added: string[]; at: number }[] = []
  let i = 0
  let j = 0
  let current: { removed: string[]; added: string[]; at: number } | null = null
  const flush = () => {
    if (current) hunks.push(current)
    current = null
  }
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      flush()
      i++
      j++
    } else if (j < m && (i === n || lcs[i]![j + 1]! >= lcs[i + 1]![j]!)) {
      current ??= { removed: [], added: [], at: i }
      current.added.push(b[j]!)
      j++
    } else {
      current ??= { removed: [], added: [], at: i }
      current.removed.push(a[i]!)
      i++
    }
  }
  flush()
  return hunks
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const targets = PAGES.filter((p) => options.rendered !== null || p.hydration !== 'search').filter(
    (p) => options.ids.length === 0 || options.ids.includes(p.id),
  )
  const themes = options.theme === 'both' ? ['dark', 'light'] : [options.theme]

  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto('about:blank')
  // tsx (esbuild) inyecta `__name` en las funciones; se define en la página.
  await page.evaluate('globalThis.__name = (fn) => fn')

  const normalize = (html: string, translateTags: boolean): Promise<string[]> =>
    page.evaluate(normalizeInPage, { html, translateTags, ignoreClient: options.ignoreClient })

  const results: { id: string; hunks: ReturnType<typeof diffLines> }[] = []
  let missing = 0

  for (const theme of themes) {
    for (const target of targets) {
      const label = `${target.id}__${theme}`
      const refFile = path.join(options.ref, `${label}.html`)
      const builtFile = options.rendered
        ? path.join(options.rendered, `${label}.html`)
        : distFile(options.dist, target)
      if (!fs.existsSync(refFile)) {
        console.log(`${label}: sin volcado de referencia (${refFile})`)
        missing++
        continue
      }
      if (!fs.existsSync(builtFile)) {
        console.log(`${label}: falta ${builtFile}`)
        missing++
        continue
      }
      const reference = await normalize(fs.readFileSync(refFile, 'utf8'), true)
      const built = await normalize(fs.readFileSync(builtFile, 'utf8'), false)
      results.push({ id: label, hunks: diffLines(reference, built) })
    }
  }

  await browser.close()

  let total = 0
  for (const { id, hunks } of results) {
    total += hunks.length
    console.log(`${id}: ${hunks.length} diferencia(s)`)
    if (!options.quiet) {
      for (const hunk of hunks) {
        console.log(`  @@ línea ${hunk.at + 1}`)
        for (const line of hunk.removed) console.log(`  - ${line.slice(0, 220)}`)
        for (const line of hunk.added) console.log(`  + ${line.slice(0, 220)}`)
      }
    }
  }
  console.log(
    `páginas comparadas: ${results.length}; con diferencias: ${results.filter((r) => r.hunks.length > 0).length}; ` +
      `diferencias totales: ${total}; sin comparar: ${missing}; modo: ${options.rendered ? 'renderizado en navegador' : options.ignoreClient ? 'HTML estático sin valores de cliente' : 'HTML estático completo'}`,
  )
  process.exit(total > 0 || missing > 0 ? 1 : 0)
}

await main()
