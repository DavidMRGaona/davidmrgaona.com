import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { analyticsAttributes } from './analytics.ts'

const config = {
  scriptUrl: 'https://stats.example.com/script.js',
  websiteId: 'abc-123',
  domain: 'example.com',
}

describe('analyticsAttributes', () => {
  it('devuelve los atributos del script', () => {
    assert.deepEqual(analyticsAttributes(config), {
      defer: true,
      src: 'https://stats.example.com/script.js',
      'data-website-id': 'abc-123',
      'data-domains': 'example.com',
      'data-do-not-track': 'true',
      'data-exclude-search': 'true',
    })
  })
  it('no emite nada si falta el identificador o la URL', () => {
    assert.equal(analyticsAttributes({ ...config, websiteId: '' }), null)
    assert.equal(analyticsAttributes({ ...config, websiteId: '  ' }), null)
    assert.equal(analyticsAttributes({ ...config, scriptUrl: '' }), null)
  })
})
