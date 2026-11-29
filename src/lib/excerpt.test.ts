import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { getExcerpt, prune } from './excerpt.ts'
import { readContentDocuments } from './test-support.ts'

const fixture = JSON.parse(
  readFileSync(
    new URL('../../qa/golden/excerpts.json', import.meta.url),
    'utf8'
  )
) as Record<string, string>

test('prune no toca textos cortos ni corta palabras', () => {
  assert.equal(prune('Hello, world', 20, '…'), 'Hello, world')
  assert.equal(prune('Hello, world', 8, '…'), 'Hello…')
  assert.equal(prune('Hello, world wide web', 12, '…'), 'Hello, world…')
})

const posts = readContentDocuments().filter((d) => d.template === 'post')

test('hay 7 extractos de referencia y 7 posts', () => {
  assert.equal(Object.keys(fixture).length, 7)
  assert.equal(posts.length, 7)
})

for (const post of posts) {
  const url = `/${post.slug}/`
  test(`extracto de ${url} coincide byte a byte con la referencia`, () => {
    const expected = fixture[url]
    assert.ok(expected, `falta ${url} en excerpts.json`)
    assert.equal(getExcerpt(post.body), expected)
  })
}
