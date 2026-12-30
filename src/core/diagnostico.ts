// Pasos y errores en .hlry/registro.log, para saber por qué algo no arrancó.
// No guarda lo que escribe la persona ni la salida de las comprobaciones.
import { closeSync, constants, existsSync, lstatSync, openSync, readFileSync, writeFileSync, writeSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { ajuste } from './ajustes.ts'
import { ignorarEstado, rutas } from './estado.ts'

const MAXIMO = 200_000
const SECRETO = /\b(gh[pousr]_|github_pat_|sk-|AIza|xox[baprs]-)[\w-]{8,}|((token|key|password|passwd|clave|secret)["']?\s*[=:]\s*)[^\s"',]+/gi

export const limpiar = (texto: string) =>
  texto.replaceAll(homedir(), '~').replaceAll(homedir().replaceAll('\\', '/'), '~').replace(SECRETO, (_, prefijo, etiqueta) => `${prefijo ?? etiqueta}***`).replace(/:\/\/[^/\s:@]+:[^/\s@]+@/g, '://***@').replace(/\b(bearer|basic)\s+[^\s"']+/gi, '$1 ***').replace(/(\s(?:-u|--user)[=\s]+["']?[^\s:"']+:)[^\s"']+/g, '$1***').replace(/\s+/g, ' ').trim().slice(0, 600)

const archivo = (raiz: string) => join(rutas(raiz).dir, 'registro.log')

/** Nunca falla: el registro no puede romper lo que registra. */
export function apuntar(raiz: string, paso: string, detalle = ''): void {
  try {
    const dir = rutas(raiz).dir
    const ruta = archivo(raiz)
    if (!existsSync(dir) || lstatSync(dir).isSymbolicLink() || ajuste(raiz, 'registro') === 'no') return
    // Se mira el enlace en sí: uno roto "no existe" para existsSync y se escribiría a través de él.
    const hay = lstatSync(ruta, { throwIfNoEntry: false })
    if (hay && !hay.isFile()) return
    if (!hay) ignorarEstado(raiz)
    else if (hay.size > MAXIMO) writeFileSync(ruta, readFileSync(ruta, 'utf8').slice(-MAXIMO / 2))
    const linea = `${new Date().toISOString().slice(0, 19)}Z ${limpiar(paso)}${detalle ? ` | ${limpiar(detalle)}` : ''}\n`
    const fd = openSync(ruta, constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | (constants.O_NOFOLLOW ?? 0), 0o600)
    try {
      writeSync(fd, linea)
    } finally {
      closeSync(fd)
    }
  } catch {}
}

export function leerRegistro(raiz: string, cuantas = 30): string {
  try {
    return readFileSync(archivo(raiz), 'utf8').trimEnd().split('\n').slice(-cuantas).join('\n')
  } catch {
    return 'sin registro todavía'
  }
}
