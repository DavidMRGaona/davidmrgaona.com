/** Regla del badge "¡Nuevo!" (`Post.js:5-12`), sin DOM. */

/** `true` si la fecha es posterior a hace un mes respecto a `now`. */
export function isNewPost(dateText: string, now: Date): boolean {
  const date = new Date(dateText)
  const oneMonthAgo = new Date(now.getTime())
  oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1)
  return date > oneMonthAgo
}
