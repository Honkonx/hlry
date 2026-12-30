// Lo que la persona vio mal al probar. Va en el siguiente goal, antes que lo demás.
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { anotar, rutas, siguienteGoal } from './estado.ts'
import { escribirEntero } from './seguro.ts'

const archivo = (raiz: string) => join(rutas(raiz).dir, 'correcciones.md')
const PENDIENTE = /^- \[ \] (C\d+) (.*)$/

const lineas = (raiz: string): string[] => (existsSync(archivo(raiz)) ? readFileSync(archivo(raiz), 'utf8').split(/\r?\n/).filter(Boolean) : [])

export const correcciones = (raiz: string): { id: string; texto: string }[] =>
  lineas(raiz).flatMap(l => {
    const m = PENDIENTE.exec(l)
    return m ? [{ id: m[1]!, texto: m[2]! }] : []
  })

export function corregir(raiz: string, texto: string): string {
  const limpio = texto.replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, 500)
  if (!limpio) throw new Error('di qué viste mal: /hlry corregir <texto>')
  const previas = lineas(raiz)
  const id = `C${previas.filter(l => l.startsWith('- [')).length + 1}`
  mkdirSync(rutas(raiz).dir, { recursive: true })
  escribirEntero(archivo(raiz), [...(previas.length ? previas : ['# Correcciones de la persona']), `- [ ] ${id} ${limpio}`].join('\n') + '\n')
  anotar(raiz, 'correccion', { id })
  return siguienteGoal(raiz)
    ? `${id} anotada: va en el siguiente goal que se lance.`
    : `${id} anotada. No quedan goals: planifícala con /hlry nuevo.`
}

/** Las que un goal cerrado llevaba. Entregadas no es resueltas: eso lo dice la persona. */
export function entregadas(raiz: string, ids: string[], goal: string): void {
  if (!ids.length || !existsSync(archivo(raiz))) return
  const nuevas = lineas(raiz).map(l => {
    const m = PENDIENTE.exec(l)
    return m && ids.includes(m[1]!) ? `- [x] ${m[1]} ${m[2]} (entregada en ${goal})` : l
  })
  escribirEntero(archivo(raiz), nuevas.join('\n') + '\n')
}
