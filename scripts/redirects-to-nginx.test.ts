import assert from 'node:assert/strict'
import fs from 'node:fs'
import { describe, it } from 'node:test'

import { convert, parseRedirects } from './redirects-to-nginx.ts'

const real = fs.readFileSync(
  new URL('../public/_redirects', import.meta.url),
  'utf8'
)

describe('redirects-to-nginx: public/_redirects real', () => {
  const rules = parseRedirects(real)
  const output = convert(real)

  it('cubre las 24 reglas', () => {
    assert.equal(rules.length, 24)
    const blocks = output.match(/^location = /gm) ?? []
    assert.equal(blocks.length, 24)
  })

  it('cada regla genera su location exacto con 301 y conserva la query', () => {
    for (const { from, to } of rules) {
      assert.ok(output.includes(`location = ${from} {`), `falta ${from}`)
      assert.ok(
        output.includes(`return 301 ${to}$is_args$args;`),
        `falta destino ${to}`
      )
    }
  })

  it('no emite nada que no sea una regla', () => {
    const lines = output
      .split('\n')
      .filter((l) => l.trim() !== '' && !l.startsWith('#'))
    for (const line of lines) {
      assert.match(
        line,
        /^(location = \/\S+ \{|\s{4}return 301 \/\S+\$is_args\$args;|\})$/
      )
    }
  })
})

describe('redirects-to-nginx: sintaxis no soportada', () => {
  const rejected: Array<[string, string]> = [
    ['comodín', '/a/* /b/ 301'],
    ['marcador :splat', '/a/* /b/:splat 301'],
    ['marcador :nombre', '/a/:slug /b/:slug 301'],
    ['estado 302', '/a/ /b/ 302'],
    ['estado 200 (rewrite)', '/a/ /b/ 200'],
    ['estado 404', '/a/ /b/ 404'],
    ['forzado', '/a/ /b/ 301!'],
    ['condición de país', '/a/ /b/ 301 Country=es'],
    ['campos de más', '/a/ /b/ 301 x'],
    ['un solo campo', '/a/'],
    ['query en el origen', '/a/?x=1 /b/ 301'],
    ['URL absoluta', '/a/ https://example.test/b/ 301'],
    ['ruta relativa', 'a/ /b/ 301'],
    ['carácter que rompe la configuración', '/a;b/ /c/ 301'],
    ['comillas', '/a"b/ /c/ 301'],
    ['llaves', '/a{b}/ /c/ 301'],
    ['redirección a sí misma', '/a/ /a/ 301'],
    ['origen duplicado', '/a/ /b/ 301\n/a/ /c/ 301'],
  ]
  for (const [name, input] of rejected) {
    it(`falla ante ${name}`, () => {
      assert.throws(() => convert(input), /public\/_redirects, línea \d+/)
    })
  }

  it('indica el número de línea de la regla problemática', () => {
    assert.throws(
      () => convert('# c\n\n/a/ /b/ 301\n/c/* /d/ 301\n'),
      /línea 4/
    )
  })
})

describe('redirects-to-nginx: sintaxis admitida', () => {
  it('ignora comentarios y líneas vacías; estado omitido vale 301', () => {
    const out = convert('# x\n\n/a/ /b/\n  /c  /d/  301  \n')
    assert.ok(out.includes('location = /a/ {'))
    assert.ok(out.includes('location = /c {'))
    assert.ok(out.includes('return 301 /d/$is_args$args;'))
  })
})
