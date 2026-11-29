import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildSearchIndex } from './search-index.ts'
import { toSummary } from './post-model.ts'

const entry = (id: string, title: string, tags: string[], date: string) => ({
  id,
  data: { title, date: new Date(date), tags },
})

test('el índice solo contiene posts, con título, tags, slug y fecha larga', () => {
  const post = toSummary(
    entry('hola', 'Hola', ['Git Hub', 'Introducción'], '2023-05-02'),
    'post'
  )
  const note = toSummary(entry('nota', 'Nota', [], '2023-05-03'), 'note')
  assert.deepEqual(buildSearchIndex([note, post]), [
    {
      slug: 'hola',
      title: 'Hola',
      tags: ['Git Hub', 'Introducción'],
      date: 'May 02, 2023',
    },
  ])
})

test('conserva el orden recibido y admite posts sin tags', () => {
  const a = toSummary(entry('a', 'A', [], '2023-01-01'), 'post')
  const b = toSummary(entry('b', 'B', [], '2022-01-01'), 'post')
  assert.deepEqual(
    buildSearchIndex([a, b]).map((e) => [e.slug, e.tags.length]),
    [
      ['a', 0],
      ['b', 0],
    ]
  )
})
