export interface PaletteColor {
  readonly name: string
  readonly color: string
}

/** Paleta del selector de color (Colors.js:3-13); el primero es el inicial. */
export const palette: readonly PaletteColor[] = [
  { name: 'Indigo', color: '#757FF8' },
  { name: 'Amarillo', color: '#ffb038' },
  { name: 'Rojo', color: '#ff5a55' },
  { name: 'Verde', color: '#74CF74' },
]
