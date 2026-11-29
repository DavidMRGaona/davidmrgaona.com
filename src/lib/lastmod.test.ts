import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildLastmod } from './lastmod.ts'
import type { ContentEntry } from './lastmod.ts'

const entry = (
  id: string,
  date: string,
  extra: { tags?: string[]; categories?: string[] } = {}
): ContentEntry => ({
  id,
  data: { title: id, date: new Date(date), ...extra },
})

const posts = [
  entry('a', '2023-01-10', { tags: ['Uno'], categories: ['Cat A'] }),
  entry('b', '2023-03-05', { tags: ['Uno', 'Dos'], categories: ['Cat B'] }),
  entry('c', '2023-02-01', { categories: ['Cat A'] }),
]
const notes = [entry('n1', '2023-04-01'), entry('n2', '2023-05-20')]
const pages = [entry('me', '2021-10-27')]
const map = buildLastmod(posts, notes, pages)
const iso = (url: string) => map.get(url)?.toISOString().slice(0, 10)

test('posts, notas y página suelta usan su propia fecha', () => {
  assert.equal(iso('/a/'), '2023-01-10')
  assert.equal(iso('/notes/n1/'), '2023-04-01')
  assert.equal(iso('/me/'), '2021-10-27')
})

test('home y /blog/ usan el post más reciente; /notes/, la nota más reciente', () => {
  assert.equal(iso('/'), '2023-03-05')
  assert.equal(iso('/blog/'), '2023-03-05')
  assert.equal(iso('/notes/'), '2023-05-20')
})

test('tags y categorías usan su post más reciente', () => {
  assert.equal(iso('/tags/uno/'), '2023-03-05')
  assert.equal(iso('/tags/dos/'), '2023-03-05')
  assert.equal(iso('/categories/cat-a/'), '2023-02-01')
})

test('las rutas sin fecha propia no tienen lastmod', () => {
  assert.equal(map.has('/projects/'), false)
})

test('es independiente del orden de entrada', () => {
  const reversed = buildLastmod(
    [...posts].reverse(),
    [...notes].reverse(),
    pages
  )
  assert.deepEqual([...reversed].sort(), [...map].sort())
})
