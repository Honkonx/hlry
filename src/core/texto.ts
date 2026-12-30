// Comprobaciones para proyectos que son texto: libros, guiones, informes, documentación.
import { existsSync, readFileSync, statSync } from 'node:fs'

export type Exigencias = { minPalabras?: number; maxPalabras?: number; contiene?: string[]; noContiene?: string[]; secciones?: string[] }

const plano = (s: string) => s.normalize('NFC').toLowerCase()
export const palabras = (s: string) => s.match(/[\p{L}\p{N}]+(['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0

/** Devuelve lo que no se cumple; vacío si pasa. */
export function revisarTexto(ruta: string, x: Exigencias): string[] {
  if (!existsSync(ruta) || !statSync(ruta).isFile()) return [`no existe ${ruta}`]
  const texto = readFileSync(ruta, 'utf8')
  const bajo = plano(texto)
  const n = palabras(texto)
  const fallos: string[] = []
  if (x.minPalabras !== undefined && n < x.minPalabras) fallos.push(`tiene ${n} palabras; se piden al menos ${x.minPalabras}`)
  if (x.maxPalabras !== undefined && n > x.maxPalabras) fallos.push(`tiene ${n} palabras; el máximo es ${x.maxPalabras}`)
  for (const c of x.contiene ?? []) if (!bajo.includes(plano(c))) fallos.push(`falta «${c}»`)
  for (const c of x.noContiene ?? []) if (bajo.includes(plano(c))) fallos.push(`no debe aparecer «${c}»`)
  const titulos = [...texto.matchAll(/^#{1,6}\s+(.+?)\s*#*$/gm)].map(m => plano(m[1]!))
  for (const s of x.secciones ?? []) if (!titulos.some(t => t.includes(plano(s)))) fallos.push(`falta la sección «${s}»`)
  return fallos
}
