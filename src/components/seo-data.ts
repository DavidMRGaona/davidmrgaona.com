import type { SeoProps } from './types.ts'

export interface SiteSeoConfig {
  title: string
  description: string
  siteUrl: string
  siteLogo: string
}

export interface SeoData {
  title: string
  description: string
  image: string
  ogUrl: string
  isPost: boolean
  jsonLd: Record<string, unknown>[]
}

/** Lógica de `SEO.jsx:6-66` del sitio original, sin dependencias de Astro. */
export function buildSeo(site: SiteSeoConfig, props: SeoProps): SeoData {
  const isPost = props.post !== undefined
  let title: string
  let description: string
  let url = site.siteUrl

  if (props.post) {
    title = props.post.title || site.title
    description = props.post.excerpt || site.description
    url = `${site.siteUrl}${props.post.path}`
  } else {
    title = props.title || site.title
    description = props.description || site.description
  }

  const image = `${site.siteUrl}${site.siteLogo}`
  const jsonLd: Record<string, unknown>[] = [
    {
      '@context': 'http://schema.org',
      '@type': 'WebSite',
      url: site.siteUrl,
      name: title,
      alternateName: title,
    },
  ]

  if (isPost) {
    jsonLd.push(
      {
        '@context': 'http://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            item: { '@id': url, name: title, image },
          },
        ],
      },
      {
        '@context': 'http://schema.org',
        '@type': 'BlogPosting',
        // El original usa la home como `url` (error conservado).
        url: site.siteUrl,
        name: title,
        alternateName: title,
        headline: title,
        image: { '@type': 'ImageObject', url: image },
        description,
      }
    )
  }

  return {
    title,
    description,
    image,
    ogUrl: isPost ? url : site.siteUrl,
    isPost,
    jsonLd,
  }
}
