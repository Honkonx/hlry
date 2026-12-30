// Archivos compartidos entre procesos: un cerrojo corto y escritura de una sola pieza.
import { mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export function escribirEntero(ruta: string, texto: string): void {
  mkdirSync(dirname(ruta), { recursive: true, mode: 0o700 })
  const temporal = `${ruta}.${process.pid}.tmp`
  writeFileSync(temporal, texto, { mode: 0o600 })
  for (let i = 0; ; i++) {
    try {
      return renameSync(temporal, ruta)
    } catch (error) {
      // En Windows el renombrado falla un instante si otro proceso está leyendo.
      if (i > 50) throw error
      dormir(10)
    }
  }
}

const dormir = (ms: number) => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

export function conCerrojo<T>(ruta: string, fn: () => T): T {
  const cerrojo = `${ruta}.lock`
  mkdirSync(dirname(ruta), { recursive: true, mode: 0o700 })
  for (let i = 0; ; i++) {
    try {
      writeFileSync(cerrojo, String(process.pid), { flag: 'wx' })
      break
    } catch (error) {
      // Un cerrojo viejo es de un proceso que murió.
      const desde = statSync(cerrojo, { throwIfNoEntry: false })?.mtimeMs
      if (desde && Date.now() - desde > 30_000) rmSync(cerrojo, { force: true })
      else if (i > 1000) throw error
      dormir(10)
    }
  }
  try {
    return fn()
  } finally {
    rmSync(cerrojo, { force: true })
  }
}
