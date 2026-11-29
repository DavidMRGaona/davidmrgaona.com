/**
 * Acceso defensivo a `localStorage` y `sessionStorage`: con el almacenamiento
 * bloqueado (modo privado, ajustes del navegador) el acceso lanza o falla, y el
 * sitio debe seguir funcionando con los valores por defecto.
 */

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** Devuelve el almacenamiento; puede lanzar si el navegador lo bloquea. */
export type StorageProvider = () => StorageLike

export const localArea: StorageProvider = () => window.localStorage
export const sessionArea: StorageProvider = () => window.sessionStorage

/** Lee una clave; `null` si no existe o el almacenamiento no es accesible. */
export function readStored(
  provider: StorageProvider,
  key: string
): string | null {
  try {
    return provider().getItem(key)
  } catch {
    return null
  }
}

/** Escribe una clave; devuelve `false` si no se pudo (sin lanzar). */
export function writeStored(
  provider: StorageProvider,
  key: string,
  value: string
): boolean {
  try {
    provider().setItem(key, value)
    return true
  } catch {
    return false
  }
}
