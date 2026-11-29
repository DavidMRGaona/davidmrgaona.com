import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rehypeAnchors } from './rehype-anchors.ts'
import { renderWithPlugins } from './test-support.ts'

const render = (body: string): Promise<string> =>
  renderWithPlugins(body, [rehypeAnchors])

const ICON_START =
  '<svg aria-hidden="true" focusable="false" height="16" version="1.1" viewBox="0 0 16 16" width="16"><path fill-rule="evenodd" d="M4 9h1v1H4c'

test('la cabecera lleva id, style y el ancla como primer hijo', async () => {
  const html = await render('## Hola mundo\n')
  assert.ok(
    html.startsWith(
      '<h2 id="hola-mundo" style="position:relative;"><a href="#hola-mundo" aria-label="hola mundo permalink" class="anchor before">' +
        ICON_START
    )
  )
  assert.ok(html.endsWith('</path></svg></a>Hola mundo</h2>'))
})

test('los ids con acentos conservan la letra y el href va codificado', async () => {
  const html = await render('## Introducción a Git\n')
  assert.ok(
    html.includes(
      '<h2 id="introducción-a-git" style="position:relative;"><a href="#introducci%C3%B3n-a-git" aria-label="introducción a git permalink"'
    )
  )
})

test('las cabeceras repetidas reciben sufijo numérico', async () => {
  const html = await render('## Uno\n\n## Uno\n')
  assert.ok(html.includes('id="uno"'))
  assert.ok(html.includes('id="uno-1"'))
  assert.ok(html.includes('href="#uno-1"'))
})

test('el texto del id incluye el código en línea', async () => {
  const html = await render('### Usar `git rebase`\n')
  assert.ok(html.includes('id="usar-git-rebase"'))
})

test('todas las cabeceras de h1 a h6 llevan ancla', async () => {
  const html = await render(
    '# a\n\n## b\n\n### c\n\n#### d\n\n##### e\n\n###### f\n'
  )
  assert.equal(html.match(/class="anchor before"/g)?.length, 6)
})
