/**
 * Compara píxel a píxel (pixelmatch, threshold 0) todos los PNG de dos
 * directorios. Uso: tsx scripts/compare-dirs.ts <dirA> <dirB>
 * Sale con código 1 si hay diferencias, tamaños distintos o archivos que faltan.
 */
import fs from 'node:fs'
import path from 'node:path'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

const [dirA, dirB] = process.argv.slice(2).map((d) => path.resolve(d))
if (!dirA || !dirB) {
  console.error('Uso: tsx scripts/compare-dirs.ts <dirA> <dirB>')
  process.exit(2)
}

const list = (d: string) => fs.readdirSync(d).filter((f) => f.endsWith('.png')).sort()
const a = list(dirA)
const b = new Set(list(dirB))

let withDiff = 0
let totalDiffPixels = 0
let missing = 0
let sizeMismatch = 0
let identicalBytes = 0

for (const f of a) {
  if (!b.has(f)) {
    missing++
    console.log(`FALTA en B: ${f}`)
    continue
  }
  const bufA = fs.readFileSync(path.join(dirA, f))
  const bufB = fs.readFileSync(path.join(dirB, f))
  if (bufA.equals(bufB)) identicalBytes++
  const pa = PNG.sync.read(bufA)
  const pb = PNG.sync.read(bufB)
  if (pa.width !== pb.width || pa.height !== pb.height) {
    sizeMismatch++
    console.log(`TAMAÑO distinto: ${f} (${pa.width}x${pa.height} vs ${pb.width}x${pb.height})`)
    continue
  }
  const diff = pixelmatch(pa.data, pb.data, undefined, pa.width, pa.height, { threshold: 0 })
  if (diff > 0) {
    withDiff++
    totalDiffPixels += diff
    console.log(`DIFERENCIA: ${f}: ${diff} px`)
  }
}
const extraInB = [...b].filter((f) => !a.includes(f)).length

console.log(
  `capturas comparadas: ${a.length - missing}; con diferencias: ${withDiff}; píxeles distintos: ${totalDiffPixels}; ` +
    `tamaño distinto: ${sizeMismatch}; faltan en B: ${missing}; sobran en B: ${extraInB}; archivos idénticos byte a byte: ${identicalBytes}`,
)
process.exit(withDiff || sizeMismatch || missing || extraInB ? 1 : 0)
