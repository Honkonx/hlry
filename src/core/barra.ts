// Añade la statusLine de hlry a un settings.json sin pisar nada de lo que ya hay.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export function ponerBarra(ajustes: string, comando: string): boolean {
  // Un JSON ilegible lanza: mejor parar que reescribir los ajustes de alguien.
  const actual = existsSync(ajustes) ? JSON.parse(readFileSync(ajustes, 'utf8').replace(/^\uFEFF/, '')) : {}
  if (actual.statusLine) return false
  mkdirSync(dirname(ajustes), { recursive: true })
  writeFileSync(ajustes, JSON.stringify({ ...actual, statusLine: { type: 'command', command: comando } }, null, 2) + '\n')
  return true
}
