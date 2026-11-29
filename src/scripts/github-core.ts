/** Lógica pura de los datos de GitHub (sin DOM ni red). */

export interface RepoStars {
  readonly name: string
  readonly stars: number
}

/** `1234` -> `1,234` según la configuración regional del navegador. */
export function formatCount(value: number): string {
  return Number(value).toLocaleString()
}

/** Texto del botón de la portada; `null` si la respuesta no trae un número. */
export function followersLabel(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null
  const followers = Number((data as Record<string, unknown>)['followers'])
  if (!Number.isFinite(followers)) return null
  return `${formatCount(followers)} Seguidores en Github`
}

/** Repositorios con nombre y estrellas; ignora lo que no tenga esa forma. */
export function parseRepos(data: unknown): RepoStars[] {
  if (!Array.isArray(data)) return []
  const repos: RepoStars[] = []
  for (const item of data as unknown[]) {
    if (typeof item !== 'object' || item === null) continue
    const { name, stargazers_count: stars } = item as Record<string, unknown>
    if (typeof name !== 'string') continue
    repos.push({ name, stars: Number(stars) })
  }
  return repos
}

/** Primer repositorio con ese nombre (como `repos.find`). */
export function findRepo(
  repos: readonly RepoStars[],
  name: string
): RepoStars | undefined {
  return repos.find((repo) => repo.name === name)
}
