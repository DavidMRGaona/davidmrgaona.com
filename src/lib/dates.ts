const longFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  month: 'long',
  day: '2-digit',
  year: 'numeric',
})

/** `May 02, 2023` (en-US, UTC). */
export function formatLongDate(date: Date): string {
  return longFormat.format(date)
}

/** `May 02`: tres letras del mes y día, sin año (como `Post.js` de origen). */
export function formatShortDate(date: Date): string {
  const [month = '', day = ''] = formatLongDate(date)
    .replace(',', '')
    .split(' ')
  return `${month.slice(0, 3)} ${day}`
}

/** Año en UTC, como cadena (`2023`). */
export function yearOf(date: Date): string {
  return String(date.getUTCFullYear())
}
