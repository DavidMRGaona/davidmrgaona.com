import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  backgroundFor,
  footerIconFor,
  iconFor,
  labelFor,
  oppositeTheme,
  parseTheme,
  themeFromClasses,
} from './theme-state.ts'

test('parseTheme solo acepta dark y light', () => {
  assert.equal(parseTheme('dark'), 'dark')
  assert.equal(parseTheme('light'), 'light')
  for (const value of [null, '', 'Dark', 'blue', 'undefined']) {
    assert.equal(parseTheme(value), null)
  }
})

test('el conmutador alterna y la clase dark decide el tema activo', () => {
  assert.equal(oppositeTheme('dark'), 'light')
  assert.equal(oppositeTheme('light'), 'dark')
  assert.equal(themeFromClasses(true), 'dark')
  assert.equal(themeFromClasses(false), 'light')
})

test('fondo, etiqueta e icono por tema', () => {
  assert.equal(backgroundFor('dark'), '#272727')
  assert.equal(backgroundFor('light'), 'white')
  assert.equal(labelFor('dark'), 'Dark')
  assert.equal(labelFor('light'), 'Light')
  assert.equal(iconFor('dark'), 'moon')
  assert.equal(iconFor('light'), 'sun')
})

test('icono del pie: variante por tema o null sin variantes', () => {
  const sources = { dark: '/white.png', light: '/dark.png' }
  assert.equal(footerIconFor('dark', sources), '/white.png')
  assert.equal(footerIconFor('light', sources), '/dark.png')
  assert.equal(footerIconFor('light', { dark: '/white.png' }), null)
  assert.equal(footerIconFor('dark', {}), null)
})
