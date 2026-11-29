import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  assertNoSlugCollisions,
  findSlugCollisions,
  slugify,
} from './slugify.ts'
import { readContentDocuments } from './test-support.ts'

/**
 * Slugify de Gatsby (`gatsby-node.js:181-189`). Solo existe aquí, para
 * recalcular las redirecciones de `public/_redirects`.
 */
function legacySlugify(value: string): string {
  const parts = value.match(
    /[A-Z]{2,}(?=[A-Z][a-z]+[0-9]*|\b)|[A-Z]?[a-z]+[0-9]*|[A-Z]|[0-9]+/g
  )
  if (!parts) throw new Error(`Sin coincidencias: ${value}`)
  return parts.map((part) => part.toLowerCase()).join('-')
}

test('slugify pliega diacríticos y normaliza separadores', () => {
  assert.equal(slugify('Dinámica de Equipo'), 'dinamica-de-equipo')
  assert.equal(slugify('Diseño de Sistemas'), 'diseno-de-sistemas')
  assert.equal(slugify('Gestión de Proyectos'), 'gestion-de-proyectos')
  assert.equal(slugify('GitHub'), 'github')
  assert.equal(slugify('Sobre mí'), 'sobre-mi')
  assert.equal(slugify('  --Hola,  Mundo!-- '), 'hola-mundo')
  assert.equal(slugify('Influencia sin Autoridad'), 'influencia-sin-autoridad')
})

test('detección de colisiones de slug', () => {
  assert.deepEqual(findSlugCollisions(['Git', 'Git', 'Otros']), [])
  assert.deepEqual(findSlugCollisions(['Diseño', 'Diseno', 'Otros']), [
    { slug: 'diseno', values: ['Diseño', 'Diseno'] },
  ])
  assert.throws(
    () => assertNoSlugCollisions('tags', ['Sobre mí', 'Sobre mi']),
    /Colisión de slugs en tags: "sobre-mi"/
  )
  assert.doesNotThrow(() => assertNoSlugCollisions('tags', ['a', 'b', 'a']))
})

const documents = readContentDocuments().filter((d) => d.template === 'post')
const tags = [...new Set(documents.flatMap((d) => d.tags))]
const categories = [...new Set(documents.flatMap((d) => d.categories))]

test('el contenido real no tiene colisiones de slug', () => {
  assert.equal(tags.length, 19)
  assert.equal(categories.length, 14)
  assert.deepEqual(findSlugCollisions(tags), [])
  assert.deepEqual(findSlugCollisions(categories), [])
})

interface Redirect {
  readonly from: string
  readonly to: string
}

function recomputeRedirects(): readonly Redirect[] {
  const redirects: Redirect[] = []
  for (const [segment, values] of [
    ['tags', tags],
    ['categories', categories],
  ] as const) {
    for (const value of values) {
      const from = `/${segment}/${legacySlugify(value)}/`
      const to = `/${segment}/${slugify(value)}/`
      if (from !== to) redirects.push({ from, to })
    }
  }
  return redirects
}

const EXPECTED: readonly Redirect[] = [
  ['tags', 'din-mica-de-equipo', 'dinamica-de-equipo'],
  ['tags', 'dise-o-de-sistemas', 'diseno-de-sistemas'],
  ['tags', 'gesti-n-de-proyectos', 'gestion-de-proyectos'],
  ['tags', 'git-hub', 'github'],
  ['tags', 'ingenier-a-de-software', 'ingenieria-de-software'],
  ['tags', 'introducci-n', 'introduccion'],
  ['tags', 'sobre-m', 'sobre-mi'],
  ['categories', 'computaci-n-en-la-nube', 'computacion-en-la-nube'],
  ['categories', 'dise-o-de-sistemas', 'diseno-de-sistemas'],
  ['categories', 'gesti-n-de-proyectos', 'gestion-de-proyectos'],
  ['categories', 'ingenier-a-de-software', 'ingenieria-de-software'],
  ['categories', 'programaci-n', 'programacion'],
].map(([segment, from, to]) => ({
  from: `/${segment}/${from}/`,
  to: `/${segment}/${to}/`,
}))

test('el recálculo da las 12 redirecciones de la tabla 3.8', () => {
  const sort = (list: readonly Redirect[]): Redirect[] =>
    [...list].sort((a, b) => a.from.localeCompare(b.from))
  assert.equal(recomputeRedirects().length, 12)
  assert.deepEqual(sort(recomputeRedirects()), sort(EXPECTED))
})

test('public/_redirects contiene exactamente las 12 reglas en ambas formas', () => {
  const text = readFileSync(
    new URL('../../public/_redirects', import.meta.url),
    'utf8'
  )
  const rules = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
  const expected: string[] = []
  for (const { from, to } of recomputeRedirects()) {
    expected.push(`${from} ${to} 301`, `${from.slice(0, -1)} ${to} 301`)
  }
  assert.equal(rules.length, 24)
  assert.deepEqual([...rules].sort(), [...expected].sort())
})

test('las redirecciones no forman cadenas ni bucles', () => {
  const origins = new Set<string>()
  for (const { from } of recomputeRedirects()) {
    origins.add(from)
    origins.add(from.slice(0, -1))
  }
  for (const { from, to } of recomputeRedirects()) {
    assert.notEqual(from, to)
    assert.ok(!origins.has(to), `cadena: ${from} -> ${to}`)
  }
})
