import fs from 'node:fs'
import path from 'node:path'

export function writeFile(file: string, data: string | Buffer): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, data)
}

export function writeJson(file: string, data: unknown): void {
  writeFile(file, JSON.stringify(data, null, 2) + '\n')
}
