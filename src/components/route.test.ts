import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { hasSidebar, isActive, normalizePath } from './route.ts'

describe('normalizePath', () => {
  it('añade la barra final y la inicial', () => {
    assert.equal(normalizePath('/blog'), '/blog/')
    assert.equal(normalizePath('blog'), '/blog/')
    assert.equal(normalizePath(''), '/')
    assert.equal(normalizePath('/'), '/')
  })
  it('decodifica secuencias porcentuales', () => {
    assert.equal(normalizePath('/a%C3%B1o/'), '/año/')
    assert.equal(normalizePath('/%E0%A4%A'), '/%E0%A4%A/')
  })
})

describe('isActive', () => {
  it('coincide solo de forma exacta', () => {
    assert.equal(isActive('/blog/', '/blog/'), true)
    assert.equal(isActive('/blog', '/blog/'), true)
    assert.equal(isActive('/blog/', '/blog'), true)
    assert.equal(isActive('/', '/'), true)
  })
  it('no es parcial', () => {
    assert.equal(isActive('/blog/otro/', '/blog/'), false)
    assert.equal(isActive('/hello-world/', '/blog/'), false)
    assert.equal(isActive('/blog/', '/'), false)
    assert.equal(isActive('/blogs/', '/blog/'), false)
  })
  it('compara rutas con acentos codificados o no', () => {
    assert.equal(isActive('/a%C3%B1o/', '/año/'), true)
  })
})

describe('hasSidebar', () => {
  it('omite la barra en /notes y /resume (subrutas y coincidencias parciales)', () => {
    assert.equal(hasSidebar('/notes/'), false)
    assert.equal(hasSidebar('/notes/que-es-un-kernel/'), false)
    assert.equal(hasSidebar('/resume/'), false)
    assert.equal(hasSidebar('/notesfoo/'), false)
    assert.equal(hasSidebar('/mis-notes-de-hoy/'), true)
  })
  it('la mantiene en el resto', () => {
    assert.equal(hasSidebar('/'), true)
    assert.equal(hasSidebar('/blog/'), true)
    assert.equal(hasSidebar('/me/'), true)
    assert.equal(hasSidebar('/404/'), true)
  })
})
