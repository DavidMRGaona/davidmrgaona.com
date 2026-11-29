/** Lógica pura de los comentarios (utterances), sin DOM. */

import type { Theme } from './theme-state.ts'

export const UTTERANCES_SRC = 'https://utteranc.es/client.js'
export const UTTERANCES_ORIGIN = 'https://utteranc.es'
export const UTTERANCES_REPO = 'davidmrgaona/comments'

/** Tema del widget según el tema activo del sitio (`div.theme`). */
export function utterancesTheme(active: Theme): string {
  return active === 'dark' ? 'github-dark' : 'github-light'
}

/** Mensaje que utterances admite por `postMessage` para cambiar de tema. */
export interface SetThemeMessage {
  readonly type: 'set-theme'
  readonly theme: string
}

export function setThemeMessage(active: Theme): SetThemeMessage {
  return { type: 'set-theme', theme: utterancesTheme(active) }
}

/** Atributos del `<script>` de utterances, en el orden del original. */
export function utterancesAttributes(
  theme: string
): ReadonlyArray<readonly [string, string]> {
  return [
    ['repo', UTTERANCES_REPO],
    ['issue-term', 'pathname'],
    ['id', 'utterances'],
    ['theme', theme],
    ['crossorigin', 'anonymous'],
  ]
}
