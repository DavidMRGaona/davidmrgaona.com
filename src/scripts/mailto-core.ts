/**
 * Lógica pura del enlace de correo (sin DOM). La dirección no se escribe
 * completa en el HTML estático: el marcado lleva las partes en `data-user` y
 * `data-domain` y el `href` `mailto:` se compone en el cliente.
 */

const PART = /^[A-Za-z0-9._+-]+$/

/** `mailto:usuario@dominio`, o `null` si falta alguna parte o no es válida. */
export function mailtoHref(
  user: string | undefined,
  domain: string | undefined
): string | null {
  if (!user || !domain || !PART.test(user) || !PART.test(domain)) return null
  return `mailto:${user}@${domain}`
}
