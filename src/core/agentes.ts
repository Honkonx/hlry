// El máximo de subagentes vivos deja de ser solo una frase en el prompt.
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { conCerrojo, escribirEntero } from './seguro.ts'

export const MAXIMO = 3
// Si el aviso de fin se pierde, el hueco se libera solo.
const CADUCA = 3 * 3_600_000

const archivo = (sesion: string) =>
  join(process.env.HLRY_HOME ?? join(homedir(), '.hlry'), 'agentes', createHash('sha256').update(sesion).digest('hex'))

function vivos(sesion: string, ahora: number): number[] {
  const ruta = archivo(sesion)
  return existsSync(ruta) ? (JSON.parse(readFileSync(ruta, 'utf8')) as number[]).filter(t => ahora - t < CADUCA) : []
}

function guardar(sesion: string, lista: number[]): void {
  escribirEntero(archivo(sesion), JSON.stringify(lista))
}

/** Apunta un subagente nuevo; devuelve el motivo si ya no cabe. */
export function entrar(sesion: string, ahora = Date.now()): string | null {
  return conCerrojo(archivo(sesion), () => {
    const lista = vivos(sesion, ahora)
    if (lista.length >= MAXIMO) return `ya hay ${MAXIMO} subagentes trabajando; espera a que termine uno`
    guardar(sesion, [...lista, ahora])
    return null
  })
}

export function salir(sesion: string, ahora = Date.now()): void {
  conCerrojo(archivo(sesion), () => guardar(sesion, vivos(sesion, ahora).slice(1)))
}
