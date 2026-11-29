/** Configuración de la analítica (subconjunto de `siteConfig.analytics`). */
export interface AnalyticsConfig {
  readonly scriptUrl: string
  readonly websiteId: string
  readonly domain: string
}

/**
 * Atributos del `<script>` de Umami (v3), o `null` si falta la URL del script
 * o el identificador del sitio.
 *
 * Referencia: https://docs.umami.is/docs/tracker-configuration
 */
export interface AnalyticsAttributes {
  defer: true
  src: string
  'data-website-id': string
  'data-domains': string
  'data-do-not-track': 'true'
  'data-exclude-search': 'true'
}

export function analyticsAttributes(
  config: AnalyticsConfig
): AnalyticsAttributes | null {
  const src = config.scriptUrl.trim()
  const websiteId = config.websiteId.trim()
  if (!src || !websiteId) return null
  return {
    defer: true,
    src,
    'data-website-id': websiteId,
    'data-domains': config.domain.trim(),
    'data-do-not-track': 'true',
    'data-exclude-search': 'true',
  }
}
