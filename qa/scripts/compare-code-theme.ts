/**
 * Fase 9: compara, a tolerancia cero, las capturas de la zona del contenido
 * (`article/`) y de los elementos (`elements/`: bloques de código, cabeceras
 * con su ancla en reposo y con el ratón encima, párrafo con código en línea)
 * del oráculo de Gatsby con las de Astro. Las páginas completas (`pages/`) no se
 * comparan: el resto de la página difiere por razones ya conocidas.
 *
 * Uso: tsx scripts/compare-code-theme.ts [--oracle <dir>] [--astro <dir>]
 * Por defecto: golden/code-theme/gatsby frente a golden/code-theme/astro.
 * Sale con código 1 si alguna captura difiere.
 */
import fs from 'node:fs'
import path from 'node:path'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import { QA_ROOT } from '../lib/env.ts'

const argv = process.argv.slice(2)
const opt = (name: string, fallback: string): string => {
  const i = argv.indexOf(name)
  return path.resolve(i >= 0 ? (argv[i + 1] ?? fallback) : fallback)
}
const root = path.join(QA_ROOT, 'golden', 'code-theme')
const oracle = opt('--oracle', path.join(root, 'gatsby'))
const astro = opt('--astro', path.join(root, 'astro'))

const read = (file: string): PNG => PNG.sync.read(fs.readFileSync(file))

let different = 0
let total = 0
let pixels = 0
for (const dir of ['article', 'elements']) {
  for (const name of fs.readdirSync(path.join(oracle, dir)).filter((f) => f.endsWith('.png')).sort()) {
    total++
    const a = path.join(oracle, dir, name)
    const b = path.join(astro, dir, name)
    if (!fs.existsSync(b)) {
      different++
      console.log(`${dir}/${name}: FALTA en Astro`)
      continue
    }
    const x = read(a)
    const y = read(b)
    if (x.width !== y.width || x.height !== y.height) {
      different++
      console.log(`${dir}/${name}: tamaño distinto (${x.width}x${x.height} frente a ${y.width}x${y.height})`)
      continue
    }
    const n = pixelmatch(x.data, y.data, undefined, x.width, x.height, { threshold: 0 })
    pixels += n
    if (n > 0) different++
    console.log(`${dir}/${name}: ${x.width}x${x.height} ${n} px distintos`)
  }
}
console.log(`RESULTADO: ${total - different} de ${total} capturas idénticas; ${pixels} px distintos en total`)
process.exit(different === 0 ? 0 : 1)
