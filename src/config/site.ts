/**
 * Metadatos del sitio (fusión de `siteMetadata` de gatsby-config.js y de
 * utils/config.js del sitio original).
 *
 * `siteUrl` es el host canónico, sin `www` (producción redirige `www` a él).
 */
export const siteConfig = {
  /** `siteMetadata.title` (con el espacio final del original). */
  title: "David M. Ramos Gaona's personal website ",
  /** `siteMetadata.description`. */
  description: 'This is my little space.',
  author: { name: 'David M. Ramos Gaona' },
  siteUrl: 'https://davidmrgaona.com',
  /** `config.siteTitle`: sufijo de los títulos de página. */
  siteTitle: 'David M. Ramos Gaona',
  /** `config.siteLogo`: imagen por defecto de og/twitter. */
  siteLogo: '/logo.png',
  themeColor: '#5183f5',
  feedTitle: 'David M. Ramos Gaona | RSS Feed',
  /**
   * Analítica web sin cookies (Umami). Todos los valores son públicos (van en
   * el HTML). Si `scriptUrl` o `websiteId` están vacíos, no se emite el script.
   */
  analytics: {
    scriptUrl: 'https://stats.davidmrgaona.com/script.js',
    websiteId: '135d21cb-cb50-4abb-9123-8338186319c8',
    /** Único dominio que registra visitas (no localhost ni previews). */
    domain: 'davidmrgaona.com',
  },
} as const
