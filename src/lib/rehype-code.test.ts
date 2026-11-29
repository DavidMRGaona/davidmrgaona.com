import assert from 'node:assert/strict'
import { test } from 'node:test'
import { highlight, renderCodeBlock, rehypeCode } from './rehype-code.ts'
import { renderWithPlugins } from './test-support.ts'

const render = (body: string): Promise<string> =>
  renderWithPlugins(body, [rehypeCode])

// Salida de gatsby-remark-prismjs 7.16.0 (oráculo de la fase 9) tras pasar por
// rehype-raw: las comillas de `data-user` y `data-host` las añade el serializador.
const GIT_PUSH =
  '<div class="gatsby-highlight" data-language="bash">' +
  '<pre style="counter-reset: linenumber NaN" class="language-bash line-numbers">' +
  '<code class="language-bash"><span class="command-line-prompt"><span data-user="root" data-host="localhost"></span></span>' +
  '<span class="token function">git</span> push <span class="token parameter variable">-u</span> origin main</code>' +
  '<span aria-hidden="true" class="line-numbers-rows" style="white-space: normal; width: auto; left: 0;"><span></span></span></pre></div>'

test('un bloque bash sale con el HTML de gatsby-remark-prismjs', async () => {
  assert.equal(
    await render('```bash\ngit push -u origin main\n```\n'),
    GIT_PUSH
  )
})

test('dos líneas: dos prompts, dos filas y el salto de línea entre ellas', async () => {
  const html = await render('```bash\ngit status\ngit log\n```\n')
  assert.equal(html.match(/<span data-user="root"/g)?.length, 2)
  assert.ok(html.includes('<span></span><span></span></span></pre>'))
  assert.ok(
    html.includes(
      'git</span> status\n<span class="token function">git</span> log</code>'
    )
  )
  // sin el salto de línea final que añade mdast-util-to-hast
  assert.ok(!html.includes('\n</code>'))
})

test('un bloque dentro de una lista conserva el wrapper', async () => {
  const html = await render('1. Paso:\n    ```bash\n    git push\n    ```\n')
  assert.match(
    html,
    /^<ol>\n<li>Paso:\n<div class="gatsby-highlight" data-language="bash">/
  )
})

test('sin lenguaje: language-text, sin prompt ni resaltado', async () => {
  assert.equal(
    await render('```\na <b> & c\n```\n'),
    '<div class="gatsby-highlight" data-language="text">' +
      '<pre style="counter-reset: linenumber NaN" class="language-text line-numbers">' +
      '<code class="language-text">a &#x3C;b> &#x26; c</code>' +
      '<span aria-hidden="true" class="line-numbers-rows" style="white-space: normal; width: auto; left: 0;"><span></span></span></pre></div>'
  )
})

test('lenguaje desconocido: texto escapado y clase del lenguaje', () => {
  const html = renderCodeBlock('x < y && "z"', 'nolang')
  assert.ok(html.includes('data-language="nolang"'))
  assert.ok(
    html.includes(
      '<code class="language-nolang">x &lt; y &amp;&amp; &quot;z&quot;</code>'
    )
  )
  assert.ok(!html.includes('command-line-prompt'))
})

test('el lenguaje se normaliza a minúsculas y javascript lleva tokens', () => {
  const html = renderCodeBlock('const a = 1', 'JavaScript')
  assert.ok(html.includes('data-language="javascript"'))
  assert.ok(html.includes('<span class="token keyword">const</span>'))
})

test('bloque vacío: sin filas de números', () => {
  assert.ok(
    renderCodeBlock('', 'bash').includes(
      'style="white-space: normal; width: auto; left: 0;"></span>'
    )
  )
})

test('highlight escapa el código sin gramática y usa la de texto de Prism si existe', () => {
  assert.equal(
    highlight("<a href='x'>", 'nolang'),
    '&lt;a href=&#39;x&#39;&gt;'
  )
  // `text` es una gramática de Prism (sin tokens): solo escapa `<` y `&`.
  assert.equal(highlight("<a href='x'>", 'text'), "&lt;a href='x'>")
})

test('el código en línea lleva language-text', async () => {
  assert.equal(
    await render('Usa `git add`.'),
    '<p>Usa <code class="language-text">git add</code>.</p>'
  )
})

test('el código en línea dentro de un enlace también', async () => {
  assert.equal(
    await render('[`git`](/blog/)'),
    '<p><a href="/blog/"><code class="language-text">git</code></a></p>'
  )
})
