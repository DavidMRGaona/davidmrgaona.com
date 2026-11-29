import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  colorByName,
  colorName,
  dropdownColors,
  parsePrimary,
} from './colors-state.ts'

test('parsePrimary acepta colores hexadecimales y descarta el resto', () => {
  for (const value of ['#757FF8', '#ffb038', '#fff']) {
    assert.equal(parsePrimary(value), value)
  }
  for (const value of [null, '', 'red', '757FF8', '#zzzzzz', 'red;x:y']) {
    assert.equal(parsePrimary(value), null)
  }
})

test('colorName es exacto y vacío fuera de la paleta', () => {
  assert.equal(colorName('#757FF8'), 'Indigo')
  assert.equal(colorName('#74CF74'), 'Verde')
  assert.equal(colorName('#757ff8'), '')
  assert.equal(colorName('#123456'), '')
})

test('el desplegable lista los colores distintos del activo', () => {
  assert.deepEqual(
    dropdownColors('#ffb038').map((item) => item.name),
    ['Indigo', 'Rojo', 'Verde']
  )
  assert.equal(dropdownColors('#123456').length, 4)
})

test('colorByName busca por el nombre mostrado', () => {
  assert.equal(colorByName('Rojo')?.color, '#ff5a55')
  assert.equal(colorByName('rojo'), undefined)
  assert.equal(colorByName(null), undefined)
})
