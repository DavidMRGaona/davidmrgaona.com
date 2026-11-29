import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildCategoryTree, toSummary } from './post-model.ts'
import type { EntryLike } from './post-model.ts'
import {
  blogDescription,
  notesDescription,
  composeTitle,
  homeSeo,
  pageSeo,
  postSeo,
  tagSeo,
  toPostItem,
  toSidebarCategories,
} from './page-props.ts'

function entry(
  id: string,
  date: string,
  extra: Partial<EntryLike['data']> = {}
): EntryLike {
  return { id, data: { title: `T ${id}`, date: new Date(date), ...extra } }
}

const post = toSummary(
  entry('a', '2023-05-02', { categories: ['Zeta', 'Ángulo'], tags: ['X y'] }),
  'post'
)
const note = toSummary(entry('n', '2023-08-12'), 'note')
const newer = toSummary(
  entry('b', '2023-08-11', { categories: ['Zeta'] }),
  'post'
)

test('toPostItem usa la URL final y las fechas largas y cortas', () => {
  assert.deepEqual(toPostItem(post), {
    title: 'T a',
    href: '/a/',
    dateLong: 'May 02, 2023',
    dateShort: 'May 02',
  })
  assert.equal(toPostItem(note).href, '/notes/n/')
})

test('toSidebarCategories conserva el orden del árbol y los posts', () => {
  const tree = buildCategoryTree([newer, post])
  assert.deepEqual(toSidebarCategories(tree), [
    {
      name: 'Zeta',
      posts: [
        { title: 'T b', href: '/b/' },
        { title: 'T a', href: '/a/' },
      ],
    },
    { name: 'Ángulo', posts: [{ title: 'T a', href: '/a/' }] },
  ])
})

test('títulos compuestos con el sufijo del sitio', () => {
  assert.equal(composeTitle('Notes'), 'Notes | David M. Ramos Gaona')
  assert.deepEqual(pageSeo('Artículos'), {
    title: 'Artículos | David M. Ramos Gaona',
  })
  assert.deepEqual(homeSeo(), { title: 'David M. Ramos Gaona', path: '/' })
  assert.deepEqual(tagSeo('Introducción', '/tags/introduccion/'), {
    title: 'Etiquetados como: Introducción | David M. Ramos Gaona',
    path: '/tags/introduccion/',
  })
})

test('pageSeo lleva la ruta solo si se indica (la 404 no tiene)', () => {
  assert.deepEqual(pageSeo('Notes', '/notes/'), {
    title: 'Notes | David M. Ramos Gaona',
    path: '/notes/',
  })
  assert.equal('path' in pageSeo('404'), false)
  assert.equal('description' in pageSeo('404'), false)
})

test('los listados llevan su descripción propia', () => {
  assert.equal(
    pageSeo('Notes', '/notes/', notesDescription).description,
    'Notas, reflexiones y cualquier otra cosa que quiera escribir.'
  )
  assert.ok(blogDescription.startsWith('Tutoriales, artículos técnicos'))
  assert.ok(blogDescription.endsWith('desarrollo que he escrito.'))
})

test('postSeo no añade sufijo y lleva ruta y extracto', () => {
  assert.deepEqual(postSeo(post, 'Extracto…'), {
    post: { title: 'T a', path: '/a/', excerpt: 'Extracto…' },
  })
})
