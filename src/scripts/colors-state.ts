/** Lógica pura del color primario (plan 5.3.2); sin acceso al DOM. */
import { palette, type PaletteColor } from '../config/colors.ts'

export const PRIMARY_KEY = 'primary'

/** Valor guardado válido: color hexadecimal (todos los de la paleta lo son). */
export function parsePrimary(raw: string | null): string | null {
  return raw !== null && /^#[0-9a-fA-F]{3,8}$/.test(raw) ? raw : null
}

/** Nombre del color activo; vacío si no está en la paleta (`Colors.js:51`). */
export function colorName(primary: string): string {
  return palette.find((item) => item.color === primary)?.name ?? ''
}

/** Colores del desplegable: los que no coinciden con el activo (`Colors.js:53-59`). */
export function dropdownColors(primary: string): PaletteColor[] {
  return palette.filter((item) => item.color !== primary)
}

/** Color de la paleta a partir de su nombre (el texto del `.color-selection`). */
export function colorByName(name: string | null): PaletteColor | undefined {
  return palette.find((item) => item.name === name)
}
