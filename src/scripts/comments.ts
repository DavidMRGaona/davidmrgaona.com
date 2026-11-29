import {
  UTTERANCES_SRC,
  utterancesAttributes,
  utterancesTheme,
} from './comments-core.ts'

function storedTheme(): string | null {
  try {
    return localStorage.getItem('theme')
  } catch {
    return null
  }
}

/** Añade el script de utterances al `div` de `section#comments` (una vez). */
function appendComments(): void {
  const box = document.querySelector('section#comments > div')
  if (!box || document.getElementById('utterances')) return

  const script = document.createElement('script')
  script.async = true
  script.src = UTTERANCES_SRC
  for (const [name, value] of utterancesAttributes(
    utterancesTheme(storedTheme())
  )) {
    script.setAttribute(name, value)
  }
  box.appendChild(script)
}

appendComments()
