// Lo que hay en el proyecto no decide dónde escribe hlry.
import { lstatSync } from 'node:fs'

export function sinEnlace(...rutas: string[]): void {
  for (const ruta of rutas)
    if (lstatSync(ruta, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error(`${ruta} es un enlace: no se escribe a través de él`)
}
