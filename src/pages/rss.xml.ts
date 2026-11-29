import rss from '@astrojs/rss'
import type { APIContext } from 'astro'
import { siteConfig } from '../config/site'
import { renderHtml } from '../lib/markdown'
import { getPostDetails } from '../lib/posts'

/** Máximo de ítems del feed (`limit: 30` de gatsby-plugin-feed). */
const FEED_LIMIT = 30
/** `<author>` de cada ítem (`custom_elements` del feed de Gatsby). */
const FEED_AUTHOR = 'hello@davidmrgaona.com'

export async function GET(context: APIContext): Promise<Response> {
  const details = (await getPostDetails()).slice(0, FEED_LIMIT)
  const items = await Promise.all(
    details.map(async ({ post, excerpt, entry }) => ({
      title: post.title,
      link: post.url,
      pubDate: post.date,
      description: excerpt,
      content: await renderHtml(entry.body ?? ''),
      author: FEED_AUTHOR,
    }))
  )
  const site = context.site ?? siteConfig.siteUrl
  const selfUrl = new URL('rss.xml', site).href
  return rss({
    title: siteConfig.feedTitle,
    description: siteConfig.description,
    site,
    xmlns: { atom: 'http://www.w3.org/2005/Atom' },
    customData: `<atom:link href="${selfUrl}" rel="self" type="application/rss+xml" />`,
    items,
  })
}
