/**
 * 0.7: excerpt, fecha y título de cada post/nota/página tomados de
 * page-data.json de la referencia, como fixtures para pruebas unitarias.
 * Se versionan (son pequeñas): qa/golden/excerpts.json y qa/golden/dates.json.
 */
import fs from 'node:fs'
import path from 'node:path'
import { QA_ROOT } from '../lib/env.ts'
import { writeJson } from '../lib/io.ts'
import { REF_PUBLIC } from '../lib/ref.ts'

const pageDataDir = path.join(REF_PUBLIC, 'page-data')
const excerpts: Record<string, string> = {}
const dates: Record<string, { date: string; title: string }> = {}

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : e.name === 'page-data.json' ? [path.join(dir, e.name)] : [],
  )

for (const file of walk(pageDataDir).sort()) {
  const json = JSON.parse(fs.readFileSync(file, 'utf8'))
  const md = json?.result?.data?.markdownRemark
  if (!md?.frontmatter) continue
  const slug = md.fields?.slug ?? '/' + path.relative(pageDataDir, path.dirname(file)) + '/'
  excerpts[slug] = md.excerpt
  dates[slug] = { date: md.frontmatter.date, title: md.frontmatter.title }
}

writeJson(path.join(QA_ROOT, 'golden', 'excerpts.json'), excerpts)
writeJson(path.join(QA_ROOT, 'golden', 'dates.json'), dates)
console.log(`fixtures: ${Object.keys(excerpts).length} entradas`)
