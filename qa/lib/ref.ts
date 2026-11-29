import path from 'node:path'
import { QA_ROOT } from './env.ts'

/** Directorio public/ del worktree de referencia (salida de Gatsby, solo lectura). */
export const REF_PUBLIC = process.env.REF_PUBLIC
  ? path.resolve(process.env.REF_PUBLIC)
  : path.resolve(QA_ROOT, '..', '..', 'davidmrgaona.com-gatsby-ref', 'public')
