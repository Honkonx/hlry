// El plan con casillas en docs/, al día con el estado. Nadie lo marca a mano.
import { existsSync, lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Estado } from './estado.ts'
import { carpetaSegura, escribir } from './exportar.ts'
import type { Plan } from './plan.ts'
import { vista } from './vista.ts'

export const CASILLAS = 'docs/planes/hlry.md'
const MARCA = '<!-- hlry:casillas -->'

export function escribirCasillas(raiz: string, plan: Plan, estado: Estado): string {
  const ruta = join(carpetaSegura(raiz, 'docs', 'planes'), 'hlry.md')
  const actual = lstatSync(ruta, { throwIfNoEntry: false })
  if (actual && (!actual.isFile() || !readFileSync(ruta, 'utf8').startsWith(MARCA)))
    throw new Error(`${CASILLAS} no lo generó hlry; muévelo antes`)
  escribir(ruta, `${MARCA}\n${vista(plan, estado, true)}`)
  return ruta
}

/** Solo si la persona ya lo pidió con "hlry casillas". Un fallo aquí no detiene el trabajo. */
export function actualizarCasillas(raiz: string, plan: Plan, estado: Estado): void {
  if (!existsSync(join(raiz, CASILLAS))) return
  try {
    escribirCasillas(raiz, plan, estado)
  } catch (error) {
    console.error(`hlry: ${(error as Error).message}`)
  }
}
