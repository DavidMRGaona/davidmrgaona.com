import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mailtoHref } from './mailto-core.ts'

test('compone el mailto a partir de las partes', () => {
  assert.equal(
    mailtoHref('hello', 'davidmrgaona.com'),
    'mailto:hello@davidmrgaona.com'
  )
})

test('rechaza partes ausentes o con caracteres no válidos', () => {
  assert.equal(mailtoHref(undefined, 'davidmrgaona.com'), null)
  assert.equal(mailtoHref('hello', undefined), null)
  assert.equal(mailtoHref('', 'davidmrgaona.com'), null)
  assert.equal(mailtoHref('hel lo', 'davidmrgaona.com'), null)
  assert.equal(mailtoHref('hello', 'a.com?cc=x@y.z'), null)
})
