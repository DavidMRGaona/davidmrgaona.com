import { isNewPost } from './badge-core.ts'

/** Marca como nuevos los `a.post[data-date]` de `root` (según la fecha actual). */
export function applyBadges(root: ParentNode = document): void {
  const now = new Date()
  for (const link of root.querySelectorAll<HTMLAnchorElement>(
    'a.post[data-date]'
  )) {
    if (!isNewPost(link.dataset['date'] ?? '', now)) continue
    link.classList.add('new')
    const badge = link.querySelector('.new-badge')
    if (badge) badge.textContent = '¡Nuevo!'
  }
}

applyBadges()
