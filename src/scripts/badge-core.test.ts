import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isNewPost } from './badge-core.ts'

const now = new Date(2023, 7, 20, 10, 0, 0) // 20-08-2023 (hora local)

test('un post de hace menos de un mes es nuevo', () => {
  assert.equal(isNewPost('Jul 24, 2023', now), true)
  assert.equal(isNewPost('August 20, 2023', now), true)
})

test('un post de hace más de un mes no es nuevo', () => {
  assert.equal(isNewPost('May 02, 2023', now), false)
  assert.equal(isNewPost('Jul 20, 2023', now), false)
})

test('sin fecha o con fecha inválida no es nuevo', () => {
  assert.equal(isNewPost('', now), false)
  assert.equal(isNewPost('no es una fecha', now), false)
})

test('no modifica la fecha recibida', () => {
  const copy = new Date(now.getTime())
  isNewPost('Jul 24, 2023', copy)
  assert.equal(copy.getTime(), now.getTime())
})

test('con el reloj de la referencia (2026-11-29) ningún post es nuevo', () => {
  const clock = new Date('2026-11-29T10:00:00Z')
  assert.equal(isNewPost('July 24, 2023', clock), false)
})
