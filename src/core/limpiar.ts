// Lo que sobra en ~/.hlry: datos de carpetas que ya no existen y temporales viejos.
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { rutaPersonal } from './estado.ts'

const HORA = 3_600_000
const POR_PROYECTO = ['aprobados', 'estados', 'ajustes', 'vigilancias', 'colas', 'permisos', 'proyectos']

const casa = () => dirname(dirname(rutaPersonal(process.cwd(), 'proyectos')))
const listado = (dir: string) => (existsSync(dir) ? readdirSync(dir).map(n => join(dir, n)) : [])
const viejo = (ruta: string, ms: number, ahora: number) => ahora - statSync(ruta).mtimeMs > ms

/** Lo que se borraría. No toca nada. */
export function sobras(ahora = Date.now()): { carpetas: string[]; archivos: string[] } {
  const perdidos = listado(join(casa(), 'proyectos'))
    .map(f => ({ clave: f.slice(dirname(f).length + 1), carpeta: readFileSync(f, 'utf8').trim() }))
    .filter(p => /^[0-9a-f]{64}$/.test(p.clave) && p.carpeta && !existsSync(p.carpeta))
  const claves = new Set(perdidos.map(p => p.clave))
  const archivos = [
    ...POR_PROYECTO.flatMap(tipo => listado(join(casa(), tipo))).filter(f => claves.has(f.slice(dirname(f).length + 1).split('.')[0]!)),
    ...listado(casa()).filter(f => f.endsWith('.tmp') && viejo(f, HORA, ahora)),
    // Lo que se recuerda de una conversación no sirve pasado un mes.
    ...['agy', 'agentes'].flatMap(d => listado(join(casa(), d))).filter(f => viejo(f, 30 * 24 * HORA, ahora)),
  ]
  return { carpetas: perdidos.map(p => p.carpeta).sort(), archivos }
}

export function limpiar(archivos: string[]): void {
  for (const f of archivos) rmSync(f, { recursive: true, force: true })
}
