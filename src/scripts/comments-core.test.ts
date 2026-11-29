import assert from 'node:assert/strict'
import { test } from 'node:test'
import { utterancesAttributes, utterancesTheme } from './comments-core.ts'

test('el tema solo es oscuro con theme=dark guardado', () => {
  assert.equal(utterancesTheme('dark'), 'github-dark')
  assert.equal(utterancesTheme('light'), 'github-light')
  assert.equal(utterancesTheme(null), 'github-light')
  assert.equal(utterancesTheme('otro'), 'github-light')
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
