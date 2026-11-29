/** Lógica pura de los comentarios (utterances), sin DOM. */

export const UTTERANCES_SRC = 'https://utteranc.es/client.js'
export const UTTERANCES_REPO = 'davidmrgaona/comments'

/**
 * Tema del widget según el valor guardado (`helpers.js:36-55`): solo con
 * `theme === 'dark'` guardado es oscuro (paridad: sin valor, `github-light`).
 */
export function utterancesTheme(storedTheme: string | null): string {
  return storedTheme === 'dark' ? 'github-dark' : 'github-light'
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
