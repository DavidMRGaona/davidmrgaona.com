import type { SidebarCategory } from '../components/types.ts'
import { toSidebarCategories } from './page-props.ts'
import { getCategoryTree } from './posts.ts'

/** Árbol de categorías para `Layout`: se pasa en todas las páginas con barra. */
export async function getSidebarCategories(): Promise<SidebarCategory[]> {
  return toSidebarCategories(await getCategoryTree())
}
