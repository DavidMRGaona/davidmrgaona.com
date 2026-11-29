import assert from 'node:assert/strict'
import { test } from 'node:test'
import { markdownOptions, renderHtml } from './markdown.ts'
import { rehypeAnchors } from './rehype-anchors.ts'
import { rehypeCode } from './rehype-code.ts'

test('un bloque de código sale como pre>code.language-bash sin atributos extra', async () => {
  const html = await renderHtml('```bash\ngit status\n```\n')
  assert.equal(
    html,
    '<pre><code class="language-bash">git status\n</code></pre>'
  )
  assert.ok(!html.includes('style='))
  assert.ok(!html.includes('tabindex'))
  assert.ok(!html.includes('<pre class'))
})

test('el código en línea del feed no lleva clase', async () => {
  assert.equal(
    await renderHtml('Usa `git add`.'),
    '<p>Usa <code>git add</code>.</p>'
  )
})

test('los enlaces externos llevan target="_blank" rel="nofollow"', async () => {
  const html = await renderHtml('[Git](https://git-scm.com/downloads)')
  assert.match(html, /^<p><a href="https:\/\/git-scm\.com\/downloads" /)
  assert.ok(html.includes('target="_blank"'))
  assert.ok(html.includes('rel="nofollow"'))
  // Mismo orden de atributos que Gatsby: href, target, rel.
  assert.equal(
    html,
    '<p><a href="https://git-scm.com/downloads" target="_blank" rel="nofollow">Git</a></p>'
  )
  // Los enlaces internos no se tocan.
  assert.equal(
    await renderHtml('[Blog](/blog/)'),
    '<p><a href="/blog/">Blog</a></p>'
  )
})

test('las comillas rectas siguen siendo rectas (sin smartypants)', async () => {
  const html = await renderHtml('Un "aterrizaje" y \'esto\' -- ... fin')
  assert.ok(html.includes('"aterrizaje"'))
  assert.ok(!/[“”‘’–—…]/.test(html))
})

test('el feed lleva cabeceras con id pero sin anclas ni resaltado de código', async () => {
  assert.equal(
    await renderHtml('## Hola mundo'),
    '<h2 id="hola-mundo">Hola mundo</h2>'
  )
  const html = await renderHtml('```bash\ngit status\n```\n')
  assert.ok(!html.includes('gatsby-highlight'))
  assert.ok(!html.includes('line-numbers'))
})

test('markdownOptions coincide con la clave markdown de astro.config.mjs', async () => {
  const { default: config } = (await import('../../astro.config.mjs')) as {
    default: {
      markdown: {
        syntaxHighlight: unknown
        processor: {
          options: {
            gfm: unknown
            smartypants: unknown
            rehypePlugins: readonly (readonly [unknown, unknown])[]
          }
        }
      }
    }
  }
  const { options } = config.markdown.processor
  // Las opciones planas de `createMarkdownProcessor` están marcadas como
  // obsoletas en sus tipos; se leen sin tipar para no arrastrar los avisos.
  const flat: Readonly<Record<string, unknown>> = { ...markdownOptions }
  assert.equal(config.markdown.syntaxHighlight, flat['syntaxHighlight'])
  assert.equal(options.gfm, flat['gfm'])
  assert.equal(options.smartypants, flat['smartypants'])
  // Las páginas añaden rehypeCode y rehypeAnchors a los plugins del feed.
  const feedPlugins = flat['rehypePlugins'] as readonly unknown[]
  assert.equal(options.rehypePlugins.length, feedPlugins.length + 2)
  assert.deepEqual(
    options.rehypePlugins.slice(0, feedPlugins.length),
    feedPlugins
  )
  assert.deepEqual(options.rehypePlugins.slice(feedPlugins.length), [
    rehypeCode,
    rehypeAnchors,
  ])
})
