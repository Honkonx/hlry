// Una sola corrida por carpeta. Un cerrojo de un proceso muerto se recupera.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { rutaPersonal, rutas } from './estado.ts'

function vive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

export function tomarCerrojo(raiz: string): () => void {
  const dir = rutas(raiz).dir
  const ruta = join(dir, 'correr.lock')
  mkdirSync(dir, { recursive: true })
  for (let intento = 0; ; intento++) {
    try {
      writeFileSync(ruta, String(process.pid), { flag: 'wx' })
      return () => rmSync(ruta, { force: true })
    } catch (error) {
      const pid = Number(readFileSync(ruta, 'utf8'))
      if (intento > 0 || (pid > 0 && vive(pid))) throw new Error(`ya corre (pid ${pid}); si no es así, borra ${ruta}`)
      rmSync(ruta, { force: true })
    }
  }
}

/** Si hay un "correr" vivo en la carpeta. */
export function ocupado(raiz: string): boolean {
  const ruta = join(rutas(raiz).dir, 'correr.lock')
  return existsSync(ruta) && vive(Number(readFileSync(ruta, 'utf8')))
}

/**
 * Quién puede escribir ahora el estado del proyecto: el gancho de parada y las
 * órdenes que lanzan goals no pueden hacerlo a la vez. null: está ocupado.
 * Un cerrojo de un proceso muerto, o de más de dos horas, se recupera.
 */
export function tomarEstado(raiz: string): (() => void) | null {
  const ruta = rutaPersonal(raiz, 'vigilancias') + '.lock'
  mkdirSync(dirname(ruta), { recursive: true, mode: 0o700 })
  for (let intento = 0; intento < 2; intento++) {
    try {
      writeFileSync(ruta, String(process.pid), { flag: 'wx' })
      return () => rmSync(ruta, { force: true })
    } catch {
      const pid = Number(existsSync(ruta) ? readFileSync(ruta, 'utf8') : 0)
      const desde = statSync(ruta, { throwIfNoEntry: false })?.mtimeMs ?? 0
      if (pid > 0 && vive(pid) && Date.now() - desde < 2 * 3_600_000) return null
      rmSync(ruta, { force: true })
    }
  }
  return null
}
