import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Parámetros del arnés. Todo lo que cambia entre la referencia (Gatsby) y el
 * sitio migrado (Astro) se resuelve aquí, a partir de variables de entorno.
 *
 *   TARGET        gatsby | astro                (por defecto: gatsby)
 *   BASE_URL      URL base; por defecto la del TARGET
 *   REFERENCE_DIR directorio con las capturas de referencia (lectura)
 *   OUT_DIR       directorio de salida de DOM, estilos y comportamiento
 *   SNAPSHOT_DIR  directorio donde toHaveScreenshot lee/escribe capturas
 */
export const QA_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export type Target = 'gatsby' | 'astro'

export const TARGET: Target = (process.env.TARGET ?? 'gatsby') as Target
if (TARGET !== 'gatsby' && TARGET !== 'astro') {
  throw new Error(`TARGET inválido: ${TARGET} (usa gatsby o astro)`)
}

const DEFAULT_URLS: Record<Target, string> = {
  gatsby: 'http://localhost:9100',
  astro: 'http://localhost:4321',
}

export const BASE_URL = (process.env.BASE_URL ?? DEFAULT_URLS[TARGET]).replace(/\/$/, '')

const abs = (p: string) => path.resolve(process.cwd(), p)

/** Referencia dorada (siempre la de Gatsby): origen de las comparaciones. */
export const REFERENCE_DIR = process.env.REFERENCE_DIR
  ? abs(process.env.REFERENCE_DIR)
  : path.join(QA_ROOT, 'golden', 'gatsby')

/** Salida de volcados (DOM, estilos computados, comportamiento). */
export const OUT_DIR = process.env.OUT_DIR
  ? abs(process.env.OUT_DIR)
  : path.join(QA_ROOT, 'golden', TARGET)

/** Capturas: en modo gatsby se escriben en la referencia; en astro se leen de ella. */
export const SNAPSHOT_DIR = process.env.SNAPSHOT_DIR ? abs(process.env.SNAPSHOT_DIR) : REFERENCE_DIR

/** HAR de fuentes de Google, grabado una vez y reproducido siempre. */
export const FONTS_HAR = process.env.FONTS_HAR
  ? abs(process.env.FONTS_HAR)
  : path.join(REFERENCE_DIR, 'fonts.har')

/** Sitio de producción (solo comparaciones de la tarea 0.2 y 0.6d). */
export const PRODUCTION_URL = process.env.PRODUCTION_URL ?? 'https://www.davidmrgaona.com'

/** Con Gatsby (referencia) la comparación es exacta; con Astro, el umbral de la fase 6. */
export const STRICT = TARGET === 'gatsby'
export const SCREENSHOT_TOLERANCE = STRICT
  ? { threshold: 0, maxDiffPixels: 0 }
  : { threshold: 0.1, maxDiffPixelRatio: 0.0005 }
