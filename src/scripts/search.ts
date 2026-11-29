import { applyBadges } from './badge.ts'
import {
  entryHref,
  filterEntries,
  groupByYear,
  highlightParts,
  parseIndex,
  shortDate,
  type SearchEntry,
} from './search-core.ts'

const INDEX_URL = '/search-index.json'
const BLOG_URL = '/blog/'

const input = document.querySelector<HTMLInputElement>('#search')
const results = document.querySelector('.search-bar + section')

function buildTitle(title: string, query: string): HTMLHeadingElement {
  const heading = document.createElement('h3')
  const parts = highlightParts(title, query)
  if (!parts) {
    heading.textContent = title
    return heading
  }
  const strong = document.createElement('strong')
  strong.className = 'highlighted'
  strong.textContent = parts.match
  heading.append(parts.before, strong, parts.after)
  return heading
}

function buildPost(entry: SearchEntry, query: string): HTMLAnchorElement {
  const link = document.createElement('a')
  link.className = 'post'
  link.href = entryHref(entry)
  link.dataset['date'] = entry.date

  const badge = document.createElement('span')
  badge.className = 'new-badge'
  const wrapper = document.createElement('span')
  wrapper.append(badge, buildTitle(entry.title, query))

  const meta = document.createElement('div')
  const short = shortDate(entry.date)
  if (short) {
    const time = document.createElement('time')
    time.textContent = short
    meta.append(time)
  }

  link.append(wrapper, meta)
  return link
}

function buildResults(
  matches: readonly SearchEntry[],
  query: string
): HTMLElement[] {
  return groupByYear(matches).map(({ year, items }) => {
    const section = document.createElement('section')
    const heading = document.createElement('h2')
    heading.textContent = year
    const posts = document.createElement('div')
    posts.className = 'posts'
    posts.append(...items.map((entry) => buildPost(entry, query)))
    section.append(heading, posts)
    return section
  })
}

function buildNoResults(): HTMLParagraphElement {
  const message = document.createElement('p')
  message.style.marginTop = '2rem'
  message.textContent = 'Lo lamento, nada coincide con la búsqueda.'
  return message
}

if (input && results) {
  // Listado completo que emite el build; se restaura al vaciar el campo.
  const fullList = [...results.childNodes]
  let entries: SearchEntry[] | null = null

  const render = (query: string): void => {
    if (!query) {
      results.replaceChildren(...fullList)
      return
    }
    // Sin índice todavía se deja lo que hay; se repinta al llegar.
    if (!entries) return
    const matches = filterEntries(entries, query)
    results.replaceChildren(
      ...(matches.length > 0
        ? buildResults(matches, query)
        : [buildNoResults()])
    )
    applyBadges(results)
  }

  input.addEventListener('input', () => {
    const query = input.value
    input.setAttribute('value', query) // como el campo controlado original
    // Con el campo vacío la URL vuelve a `/blog/` (sin conservar `?search=`).
    const url = query
      ? `${BLOG_URL}?search=${encodeURIComponent(query)}`
      : BLOG_URL
    if (location.pathname + location.search !== url) {
      history.pushState(null, '', url)
    }
    render(query)
  })

  document
    .querySelector('img.search-icon')
    ?.addEventListener('click', () => input.focus())

  const initial = new URLSearchParams(location.search).get('search')
  if (initial) {
    input.value = initial
    input.setAttribute('value', initial)
  }

  fetch(INDEX_URL)
    .then((response) => response.json() as Promise<unknown>)
    .then((data) => {
      entries = parseIndex(data)
      render(input.value)
    })
    .catch((error: unknown) => {
      console.error('No se pudo cargar el índice de búsqueda', error)
    })
}
