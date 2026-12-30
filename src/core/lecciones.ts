// Al cerrar un goal que costó, lo apunta en la memoria del proyecto (si la usa).
import { appendFileSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sinEnlace } from './enlaces.ts'
import type { Estado } from './estado.ts'
import type { Goal } from './plan.ts'

export function apuntarLeccion(raiz: string, goal: Goal, estado: Estado, fecha = new Date().toISOString().slice(0, 10)): boolean {
  if (!existsSync(join(raiz, '.memory'))) return false
  const costaron = goal.tareas.filter(t => {
    const e = estado.tareas[t.id]!
    return e.situacion === 'bloqueada' || e.ultimoFallo
  })
  if (!costaron.length) return false
  const ruta = join(raiz, '.memory', 'lecciones-hlry.md')
  sinEnlace(join(raiz, '.memory'), ruta)
  if (!existsSync(ruta)) writeFileSync(ruta, '# Lo que costó (lo escribe hlry)\n\nSolo órdenes y códigos de salida, sin la salida completa.\n')
  appendFileSync(
    ruta,
    `\n## ${fecha} · ${goal.id} ${goal.titulo} (${estado.goals[goal.id]!.situacion})\n${costaron
      .map(t => `- ${t.id} ${t.titulo}: ${estado.tareas[t.id]!.ultimoFallo ?? estado.tareas[t.id]!.motivo ?? 'bloqueada'}`)
      .join('\n')}\n`,
  )
  return true
}
