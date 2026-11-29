import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readStored, writeStored, type StorageLike } from './storage.ts'

function memory(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  }
}

const blocked = (): StorageLike => {
  throw new Error('SecurityError')
}

test('lee y escribe en un almacenamiento normal', () => {
  const store = memory()
  assert.equal(
    readStored(() => store, 'a'),
    null
  )
  assert.equal(
    writeStored(() => store, 'a', '1'),
    true
  )
  assert.equal(
    readStored(() => store, 'a'),
    '1'
  )
})

test('con el almacenamiento bloqueado no lanza', () => {
  assert.equal(readStored(blocked, 'a'), null)
  assert.equal(writeStored(blocked, 'a', '1'), false)
})

test('si setItem lanza (cuota) devuelve false', () => {
  const store: StorageLike = {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError')
    },
  }
  assert.equal(
    writeStored(() => store, 'a', '1'),
    false
  )
})
