import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  setThemeMessage,
  utterancesAttributes,
  utterancesTheme,
} from './comments-core.ts'

test('el tema del widget sigue al tema activo', () => {
  assert.equal(utterancesTheme('dark'), 'github-dark')
  assert.equal(utterancesTheme('light'), 'github-light')
})

test('el mensaje de cambio de tema es el que admite utterances', () => {
  assert.deepEqual(setThemeMessage('dark'), {
    type: 'set-theme',
    theme: 'github-dark',
  })
  assert.deepEqual(setThemeMessage('light'), {
    type: 'set-theme',
    theme: 'github-light',
  })
})

test('atributos del script como en helpers.js', () => {
  assert.deepEqual(utterancesAttributes('github-dark'), [
    ['repo', 'davidmrgaona/comments'],
    ['issue-term', 'pathname'],
    ['id', 'utterances'],
    ['theme', 'github-dark'],
    ['crossorigin', 'anonymous'],
  ])
})
