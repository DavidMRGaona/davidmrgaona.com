import { mailtoHref } from './mailto-core.ts'

/**
 * Compone el `href` de los enlaces `a[data-user][data-domain]`. Sin
 * JavaScript conservan el `href` del marcado (una página con el contacto).
 */
for (const link of document.querySelectorAll<HTMLAnchorElement>(
  'a[data-user][data-domain]'
)) {
  const href = mailtoHref(link.dataset.user, link.dataset.domain)
  if (href) link.href = href
}
