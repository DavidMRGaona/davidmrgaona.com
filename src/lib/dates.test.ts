import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { formatLongDate, formatShortDate, yearOf } from './dates.ts'
import { readContentDocuments } from './test-support.ts'

interface DateFixture {
  readonly date?: string
  readonly title: string
}

const fixture = JSON.parse(
  readFileSync(new URL('../../qa/golden/dates.json', import.meta.url), 'utf8')
) as Record<string, DateFixture>

/** Algoritmo de `Post.js:14-20` de origen, aplicado a la fecha larga. */
function legacyShortDate(long: string): string {
  const parts = long.split(' ')
  parts.pop()
  parts[0] = (parts[0] ?? '').slice(0, 3)
  return parts.join(' ').slice(0, -1)
}

const documents = readContentDocuments()

test('hay 10 documentos y 10 entradas de fecha', () => {
  assert.equal(documents.length, 10)
  assert.equal(Object.keys(fixture).length, 10)
})

for (const doc of documents) {
  const url = doc.template === 'note' ? `/notes/${doc.slug}/` : `/${doc.slug}/`
  const expected = fixture[url]

  test(`fecha de ${url}`, () => {
    assert.ok(expected, `falta ${url} en dates.json`)
    assert.equal(expected.title, doc.title)
    const date = new Date(doc.date)
    if (doc.template === 'page') {
      // La página `me` no muestra fecha: el fixture no la incluye.
      assert.equal(expected.date, undefined)
      return
    }
    assert.ok(expected.date)
    assert.equal(formatLongDate(date), expected.date)
    assert.equal(formatShortDate(date), legacyShortDate(expected.date))
    assert.equal(yearOf(date), expected.date.split(', ')[1])
  })
}

test('formatos largo y corto de ejemplo', () => {
  const date = new Date('2023-05-02')
  assert.equal(formatLongDate(date), 'May 02, 2023')
  assert.equal(formatShortDate(date), 'May 02')
  assert.equal(formatShortDate(new Date('2023-09-05')), 'Sep 05')
  assert.equal(yearOf(date), '2023')
})
