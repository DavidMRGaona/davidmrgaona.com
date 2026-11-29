/**
 * Slug de tags y categorías: pliega diacríticos (NFD), pasa a minúsculas y
 * sustituye todo lo que no sea [a-z0-9] por un guion.
 */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export interface SlugCollision {
  readonly slug: string
  readonly values: readonly string[]
}

/**
 * Devuelve los grupos de valores distintos que producen el mismo slug.
 * Los valores repetidos (mismo texto) no cuentan como colisión.
 */
export function findSlugCollisions(
  values: Iterable<string>
): readonly SlugCollision[] {
  const bySlug = new Map<string, Set<string>>()
  for (const value of values) {
    const slug = slugify(value)
    const group = bySlug.get(slug)
    if (group) group.add(value)
    else bySlug.set(slug, new Set([value]))
  }
  const collisions: SlugCollision[] = []
  for (const [slug, group] of bySlug) {
    if (group.size > 1) collisions.push({ slug, values: [...group] })
  }
  return collisions
}

/** Falla (y con ello el build) si dos valores distintos comparten slug. */
export function assertNoSlugCollisions(
  kind: string,
  values: Iterable<string>
): void {
  const collisions = findSlugCollisions(values)
  if (collisions.length === 0) return
  const detail = collisions
    .map(
      ({ slug, values: group }) =>
        `"${slug}" <- ${group.map((v) => `"${v}"`).join(', ')}`
    )
    .join('; ')
  throw new Error(`Colisión de slugs en ${kind}: ${detail}`)
}
