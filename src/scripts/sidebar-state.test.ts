import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  parseOpenCategories,
  parseSidebarMode,
  resolveOpenCategories,
  serializeOpenCategories,
  sidebarModeFor,
} from './sidebar-state.ts'

test('sidebarModeFor y parseSidebarMode', () => {
  assert.equal(sidebarModeFor(true), 'collapsed')
  assert.equal(sidebarModeFor(false), 'expanded')
  assert.equal(parseSidebarMode('collapsed'), 'collapsed')
  assert.equal(parseSidebarMode('expanded'), 'expanded')
  for (const value of [null, '', 'open', 'true']) {
    assert.equal(parseSidebarMode(value), null)
  }
})

test('serializeOpenCategories guarda solo las abiertas, en orden', () => {
  assert.equal(
    serializeOpenCategories([
      { name: 'A', open: true },
      { name: 'B', open: false },
      { name: 'Ñ "x"', open: true },
    ]),
    '["A","Ñ \\"x\\""]'
  )
  assert.equal(serializeOpenCategories([{ name: 'A', open: false }]), '[]')
})

test('parseOpenCategories ignora lo que no es una lista de textos', () => {
  assert.deepEqual(parseOpenCategories('["A","B"]'), ['A', 'B'])
  assert.deepEqual(parseOpenCategories('[]'), [])
  for (const raw of [
    null,
    '',
    '{',
    'null',
    '{"a":1}',
    '[1]',
    '["A",2]',
    '"A"',
  ]) {
    assert.equal(parseOpenCategories(raw), null)
  }
})

test('resolveOpenCategories: sin lista guardada deja el estado del build', () => {
  assert.equal(
    resolveOpenCategories([{ name: 'A', current: true }], null),
    null
  )
})

test('resolveOpenCategories: la auto-expansión se aplica sobre lo guardado', () => {
  const categories = [
    { name: 'A', current: false },
    { name: 'B', current: true },
    { name: 'C', current: false },
  ]
  assert.deepEqual(resolveOpenCategories(categories, ['A']), [
    { name: 'A', open: true },
    { name: 'B', open: true },
    { name: 'C', open: false },
  ])
  // lista vacía: todo cerrado salvo la del post actual
  assert.deepEqual(resolveOpenCategories(categories, []), [
    { name: 'A', open: false },
    { name: 'B', open: true },
    { name: 'C', open: false },
  ])
})
