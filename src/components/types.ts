/** Elemento de un listado de posts o notas (`Posts`, `Post`). */
export interface PostItem {
  title: string
  /** Ruta final, con barras: `/slug/` o `/notes/slug/`. */
  href: string
  /** Fecha larga `May 02, 2023`: va en `data-date` y da el año del grupo. */
  dateLong?: string | undefined
  /** Fecha corta `May 02` (texto del `<time>`). */
  dateShort?: string | undefined
  /** Fecha ISO; solo respaldo de `dateLong` para `data-date` y el año. */
  dateIso?: string | undefined
}

export interface SidebarPost {
  title: string
  /** Ruta final con barras: `/slug/`. */
  href: string
}

/** Categoría de la barra lateral, con sus posts (fecha descendente). */
export interface SidebarCategory {
  name: string
  posts: SidebarPost[]
}

/** Datos del post actual para `Seo` (`postSEO`/`postNode`/`postPath`). */
export interface SeoPost {
  title: string
  /** Ruta con barras: `/slug/`. */
  path: string
  /** Extracto autogenerado; si falta se usa la descripción del sitio. */
  excerpt?: string | undefined
}

export interface SeoProps {
  /** Título completo ya compuesto (`Artículos | David M. Ramos Gaona`). */
  title?: string | undefined
  description?: string | undefined
  /** Ruta propia de la página, con barras (`/blog/`); da el canonical. */
  path?: string | undefined
  /** Solo en posts: sobrescribe título/descripción y añade og:type, etc. */
  post?: SeoPost | undefined
}
