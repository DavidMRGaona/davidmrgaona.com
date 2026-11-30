/**
 * Traduce `public/_redirects` (formato `_redirects`) a bloques `location` de
 * nginx. Solo admite el subconjunto que usa el sitio: `origen destino [301]`
 * con rutas absolutas literales. Cualquier otra sintaxis (comodines, marcadores
 * `:nombre`, estados distintos de 301, `!` de forzado, condiciones, URL
 * absolutas, orígenes duplicados) lanza un error: nunca se ignora una regla.
 *
 * Uso: node scripts/redirects-to-nginx.ts [entrada] [salida]
 *   entrada  por defecto public/_redirects
 *   salida   por defecto la salida estándar
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export interface RedirectRule {
  line: number
  from: string
  to: string
}

/** Ruta literal: solo caracteres que nginx toma tal cual dentro de un `location =`. */
const LITERAL_PATH = /^\/[A-Za-z0-9._~%/-]*$/

const fail = (line: number, message: string, raw: string): never => {
  throw new Error(`public/_redirects, línea ${line}: ${message}: "${raw}"`)
}

export function parseRedirects(source: string): RedirectRule[] {
  const rules: RedirectRule[] = []
  const seen = new Map<string, number>()

  source.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1
    const text = raw.trim()
    if (text === '' || text.startsWith('#')) return

    const fields = text.split(/\s+/)
    if (fields.length < 2 || fields.length > 3) {
      fail(line, 'se esperaban 2 o 3 campos (origen destino [301])', raw)
    }
    const [from = '', to = '', status = '301'] = fields

    if (status !== '301') {
      fail(line, `estado ${status} no soportado (solo 301)`, raw)
    }
    for (const [label, value] of [
      ['origen', from],
      ['destino', to],
    ] as const) {
      if (/[*:?!=@]/.test(value)) {
        fail(
          line,
          `${label} con comodín, marcador o condición no soportado`,
          raw
        )
      }
      if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
        fail(line, `${label} con URL absoluta no soportado`, raw)
      }
      if (!LITERAL_PATH.test(value)) {
        fail(line, `${label} debe ser una ruta absoluta literal`, raw)
      }
    }
    if (from === to) fail(line, 'la regla redirige a sí misma', raw)
    const previous = seen.get(from)
    if (previous !== undefined) {
      fail(line, `origen duplicado (ya definido en la línea ${previous})`, raw)
    }
    seen.set(from, line)
    rules.push({ line, from, to })
  })

  return rules
}

export function renderNginx(rules: readonly RedirectRule[]): string {
  const blocks = rules.map(
    ({ from, to }) =>
      `location = ${from} {\n    return 301 ${to}$is_args$args;\n}\n`
  )
  return (
    '# Generado por scripts/redirects-to-nginx.ts a partir de public/_redirects.\n' +
    '# No editar a mano: cambia public/_redirects y vuelve a generar.\n\n' +
    blocks.join('\n')
  )
}

export function convert(source: string): string {
  return renderNginx(parseRedirects(source))
}

const isMain =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isMain) {
  const [input = 'public/_redirects', output] = process.argv.slice(2)
  try {
    const result = convert(fs.readFileSync(input, 'utf8'))
    if (output === undefined) process.stdout.write(result)
    else fs.writeFileSync(output, result)
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
