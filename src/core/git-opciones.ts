// Cómo se llama a git sobre un proyecto: su configuración no decide qué programas se ejecutan.
import { homedir } from 'node:os'
import { join } from 'node:path'
import { ajuste } from './ajustes.ts'

export function opcionesGit(raiz: string): string[] {
  // Sin fsmonitor y sin comillas en los nombres con tildes.
  const fijas = ['-c', 'core.fsmonitor=false', '-c', 'core.quotepath=off']
  // Una carpeta que no existe: ningún hook que ejecutar.
  if (ajuste(raiz, 'ganchos-git') === 'si') return fijas
  return [...fijas, '-c', `core.hooksPath=${join(process.env.HLRY_HOME ?? join(homedir(), '.hlry'), 'sin-ganchos')}`]
}
