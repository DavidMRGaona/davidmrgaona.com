import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildCategoryTree,
  collectTerms,
  compareEntries,
  groupByYear,
  postsFoundMessage,
  postsInCategory,
  postsWithTag,
  sortEntries,
  toSummary,
} from './post-model.ts'
import type { EntryLike } from './post-model.ts'

function entry(
  id: string,
  date: string,
  extra: Partial<EntryLike['data']> = {}
): EntryLike {
  return { id, data: { title: `T ${id}`, date: new Date(date), ...extra } }
}

const entries: readonly EntryLike[] = [
  entry('a', '2023-05-02', {
    tags: ['Sobre mí', 'GitHub'],
    categories: ['Otros', 'Ángulos'],
  }),
  entry('b', '2023-08-11', { tags: ['GitHub'], categories: ['Git'] }),
  entry('c', '2022-12-31', { categories: ['Git'] }),
  entry('d', '2023-08-11', { description: 'desc' }),
]

test('orden por fecha descendente con desempate por id', () => {
  assert.deepEqual(
    sortEntries(entries).map((e) => e.id),
    ['b', 'd', 'a', 'c']
  )
  assert.ok(
    compareEntries(entry('x', '2023-01-01'), entry('y', '2023-01-01')) < 0
  )
})

test('toSummary calcula URLs, fechas y términos', () => {
  const post = toSummary(entries[0] as EntryLike, 'post')
  assert.equal(post.url, '/a/')
  assert.equal(post.dateLong, 'May 02, 2023')
  assert.equal(post.dateShort, 'May 02')
  assert.equal(post.year, '2023')
  assert.deepEqual(
    post.tags.map((t) => [t.name, t.slug, t.url]),
    [
      ['Sobre mí', 'sobre-mi', '/tags/sobre-mi/'],
      ['GitHub', 'github', '/tags/github/'],
    ]
  )
  assert.equal(toSummary(entries[0] as EntryLike, 'note').url, '/notes/a/')
  assert.deepEqual(toSummary(entries[2] as EntryLike, 'post').tags, [])
})

test('groupByYear: años descendentes y orden interno conservado', () => {
  const posts = sortEntries(entries).map((e) => toSummary(e, 'post'))
  const groups = groupByYear(posts)
  assert.deepEqual(
    groups.map((g) => [g.year, g.items.map((p) => p.id)]),
    [
      ['2023', ['b', 'd', 'a']],
      ['2022', ['c']],
    ]
  )
})

test('árbol de categorías: Array.sort() por defecto y posts por fecha', () => {
  const posts = sortEntries(entries).map((e) => toSummary(e, 'post'))
  const tree = buildCategoryTree(posts)
  // `.sort()` ordena por unidades UTF-16: "Ángulos" va después de "Otros".
  assert.deepEqual(
    tree.map((n) => n.category.name),
    ['Git', 'Otros', 'Ángulos']
  )
  assert.deepEqual(
    tree[0]?.posts.map((p) => p.id),
    ['b', 'c']
  )
  assert.equal(tree[2]?.category.slug, 'angulos')
})

test('términos y filtros', () => {
  const posts = sortEntries(entries).map((e) => toSummary(e, 'post'))
  assert.deepEqual(
    collectTerms(posts, 'tags').map((t) => t.name),
    ['GitHub', 'Sobre mí']
  )
  assert.deepEqual(
    postsWithTag(posts, 'GitHub').map((p) => p.id),
    ['b', 'a']
  )
  assert.deepEqual(
    postsInCategory(posts, 'Git').map((p) => p.id),
    ['b', 'c']
  )
})

test('colisión de slugs entre tags distintos', () => {
  const posts = [
    toSummary(entry('a', '2023-01-01', { tags: ['Diseño'] }), 'post'),
    toSummary(entry('b', '2023-01-02', { tags: ['Diseno'] }), 'post'),
  ]
  assert.throws(() => collectTerms(posts, 'tags'), /Colisión de slugs en tags/)
})

test('mensaje de recuento', () => {
  assert.equal(postsFoundMessage(1), ' artículo encontrado.')
  assert.equal(postsFoundMessage(0), ' artículos encontrados.')
  assert.equal(postsFoundMessage(3), ' artículos encontrados.')
})
