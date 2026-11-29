import {
  findRepo,
  followersLabel,
  formatCount,
  parseRepos,
  type RepoStars,
} from './github-core.ts'

const API = 'https://api.github.com/users/davidmrgaona'

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url)
  return response.json()
}

/** Portada: sustituye el texto `0 Seguidores en Github`. */
async function loadFollowers(button: Element): Promise<void> {
  const label = followersLabel(await getJson(API))
  if (label === null) return
  const textNode = [...button.childNodes]
    .reverse()
    .find((node) => node.nodeType === Node.TEXT_NODE)
  if (textNode) textNode.nodeValue = label
}

function renderStars(box: Element, repo: string, stars: number, icon: string) {
  const img = document.createElement('img')
  img.src = icon
  img.alt = 'Stargazers'

  const link = document.createElement('a')
  link.href = `https://github.com/davidmrgaona/${repo}/stargazers`
  link.textContent = formatCount(stars)

  const span = document.createElement('span')
  span.append(link, ' stars on GitHub')

  box.replaceChildren(img, span)
}

/** Proyectos: una sola llamada y un bloque `.stars` por repositorio. */
async function loadStars(projects: Element[]): Promise<void> {
  const repos: RepoStars[] = parseRepos(
    await getJson(`${API}/repos?per_page=100`)
  )
  for (const project of projects) {
    const name = project.getAttribute('data-repo') ?? ''
    const box = project.querySelector('.stars')
    const repo = findRepo(repos, name)
    if (!box || !repo) continue
    const icon =
      project.closest('[data-stars-icon]')?.getAttribute('data-stars-icon') ??
      ''
    renderStars(box, name, repo.stars, icon)
  }
}

function run(task: Promise<void>): void {
  // Si la llamada falla se conserva el estado inicial, sin ruido en consola.
  task.catch(() => undefined)
}

const followersButton = document.querySelector('.hero-buttons a.icon-button')
if (followersButton) run(loadFollowers(followersButton))

const projects = [...document.querySelectorAll('.project[data-repo]')]
if (projects.length > 0) run(loadStars(projects))
