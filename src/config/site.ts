/**
 * Metadatos del sitio (fusión de `siteMetadata` de gatsby-config.js y de
 * utils/config.js del sitio original).
 *
 * `siteUrl` conserva `www` por ahora: pasa al host canónico sin `www` en la
 * fase 5.
 */
export const siteConfig = {
  /** `siteMetadata.title` (con el espacio final del original). */
  title: "David M. Ramos Gaona's personal website ",
  /** `siteMetadata.description`. */
  description: 'This is my little space.',
  author: { name: 'David M. Ramos Gaona' },
  siteUrl: 'https://www.davidmrgaona.com',
  /** `config.siteTitle`: sufijo de los títulos de página. */
  siteTitle: 'David M. Ramos Gaona',
  /** `config.siteLogo`: imagen por defecto de og/twitter. */
  siteLogo: '/logo.png',
  themeColor: '#5183f5',
  feedTitle: 'David M. Ramos Gaona | RSS Feed',
} as const
