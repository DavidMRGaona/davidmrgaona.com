import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  filterEntries,
  groupByYear,
  highlightParts,
  parseIndex,
  shortDate,
  tokenize,
  type SearchEntry,
} from './search-core.ts'

const entry = (
  title: string,
  tags: string[] = [],
  date = 'May 02, 2023'
): SearchEntry => ({ slug: 's', title, tags, date })

const titles = (es: readonly SearchEntry[]) => es.map((e) => e.title)

test('tokenize: minúsculas y separador \\W+ (las letras no ASCII separan)', () => {
  assert.deepEqual(tokenize('Introducción al Git-Hub!'), [
    'introducci',
    'n',
    'al',
    'git',
    'hub',
  ])
  assert.deepEqual(tokenize(' % '), [])
  assert.deepEqual(tokenize(''), [])
})

test('coincidencia por prefijo de palabra, no por subcadena', () => {
  const es = [entry('Liderazgo y equipos'), entry('Hello World!')]
  assert.deepEqual(titles(filterEntries(es, 'lider')), ['Liderazgo y equipos'])
  assert.deepEqual(titles(filterEntries(es, 'azgo')), [])
  assert.deepEqual(titles(filterEntries(es, 'WORLD')), ['Hello World!'])
})

test('AND entre términos y coincidencia en tags', () => {
  const es = [
    entry('Control de versiones con Git y GitHub', ['git', 'principiantes']),
    entry('Otro', ['git']),
  ]
  assert.deepEqual(titles(filterEntries(es, 'git princ')), [
    'Control de versiones con Git y GitHub',
  ])
  assert.deepEqual(titles(filterEntries(es, 'git hub')), [])
  assert.equal(filterEntries(es, 'principiantes').length, 1)
})

test('las palabras clave del JSON ya no coinciden con todo', () => {
  const es = [entry('Hola', ['git'])]
  assert.deepEqual(filterEntries(es, 'title'), [])
  assert.deepEqual(filterEntries(es, 'tags'), [])
})

test('acentos: introducción coincide, introduccion no (paridad)', () => {
  const es = [entry('Introducción al desarrollo web')]
  assert.equal(filterEntries(es, 'introducción').length, 1)
  assert.equal(filterEntries(es, 'introduccion').length, 0)
})

test('consultas sin términos no devuelven nada', () => {
  const es = [entry('Hola')]
  for (const q of ['', ' ', '%', '  %  ', '¿?']) {
    assert.deepEqual(filterEntries(es, q), [], JSON.stringify(q))
  }
})

test('highlightParts: respeta mayúsculas del título y la longitud de la consulta', () => {
  assert.deepEqual(highlightParts('Liderazgo y Dinámica', 'lider'), {
    before: '',
    match: 'Lider',
    after: 'azgo y Dinámica',
  })
  assert.deepEqual(highlightParts('Hola Mundo', 'mun'), {
    before: 'Hola ',
    match: 'Mun',
    after: 'do',
  })
  assert.equal(highlightParts('Hola', 'zzz'), null)
  assert.equal(highlightParts('Hola', ''), null)
})

test('highlightParts: escapa caracteres especiales de regex', () => {
  assert.deepEqual(highlightParts('¿Qué (es) esto?', '(es)'), {
    before: '¿Qué ',
    match: '(es)',
    after: ' esto?',
  })
  assert.equal(highlightParts('abc', '.*'), null)
})

test('highlightParts: una consulta de varias palabras debe aparecer literal', () => {
  assert.equal(
    highlightParts('Control de versiones', 'versiones control'),
    null
  )
  assert.equal(
    highlightParts('Control de versiones', 'de ver')?.match,
    'de ver'
  )
})

test('groupByYear: años descendentes y orden estable dentro del año', () => {
  const es = [
    entry('a', [], 'May 02, 2022'),
    entry('b', [], 'May 02, 2023'),
    entry('c', [], 'Jan 01, 2022'),
    entry('d', [], 'Jan 01, 2023'),
  ]
  assert.deepEqual(
    groupByYear(es).map((g) => [g.year, titles(g.items)]),
    [
      ['2023', ['b', 'd']],
      ['2022', ['a', 'c']],
    ]
  )
})

test('shortDate: mismo resultado que Post.js', () => {
  assert.equal(shortDate('May 02, 2023'), 'May 02')
  assert.equal(shortDate('September 12, 2023'), 'Sep 12')
  assert.equal(shortDate(''), '')
})

test('parseIndex: descarta lo que no tiene la forma esperada', () => {
  assert.deepEqual(parseIndex({}), [])
  assert.deepEqual(
    parseIndex([
      { slug: 'a', title: 'A', tags: ['x', 1], date: 'May 02, 2023' },
      { slug: 1 },
      null,
      { slug: 'b', title: 'B' },
    ]),
    [
      { slug: 'a', title: 'A', tags: ['x'], date: 'May 02, 2023' },
      { slug: 'b', title: 'B', tags: [], date: '' },
    ]
  )
})
