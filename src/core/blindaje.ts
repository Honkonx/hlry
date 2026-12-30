// Qué archivos no puede cambiar la IA mientras persigue un goal.
import { statSync } from 'node:fs'
import { join } from 'node:path'
import type { Goal, Tarea } from './plan.ts'

// Solo lo que es claramente una prueba: proteger el código que se comprueba impediría escribirlo.
const PRUEBA = /(^|\/)(tests?|metas|__tests__|specs?)\/|\.(test|spec)\.[cm]?[jt]sx?$|(^|\/)test_[^/]*\.py$/

/** Las pruebas que las comprobaciones de estas tareas nombran una a una. */
export const pruebasDe = (tareas: Tarea[]): string[] =>
  tareas
    .flatMap(t => t.comprobacion.flatMap(c => c.cmd.slice(1)))
    .map(a => a.replaceAll('\\', '/'))
    .filter(a => !a.startsWith('-') && !a.includes('*') && PRUEBA.test(a))

const esArchivo = (ruta: string) => statSync(ruta, { throwIfNoEntry: false })?.isFile() ?? false

/** Lo declarado en "protege" y las pruebas nombradas, si ya existen. */
export function blindables(raiz: string, tareas: Tarea[], editables: Tarea[] = tareas): string[] {
  // "archivos" dice que esa tarea tiene que escribir ahí.
  const propios = new Set(editables.flatMap(t => t.archivos ?? []))
  return [...new Set([...tareas.flatMap(t => t.protege ?? []), ...pruebasDe(tareas)])].filter(p => !propios.has(p) && esArchivo(join(raiz, p)))
}

export const tareasDe = (goals: Goal[]): Tarea[] => goals.flatMap(g => g.tareas)
