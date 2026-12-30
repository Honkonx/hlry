// En qué anda el proyecto, a partir de lo que hlry ya guarda.
import { existsSync, readFileSync } from 'node:fs'
import { ocupado } from './cerrojo.ts'
import { cargarEstado, estaAprobado, rutaPersonal, rutas } from './estado.ts'
import { cargarPlan } from './plan.ts'

export function fase(raiz: string): string {
  const r = rutas(raiz)
  if (!existsSync(r.plan)) return 'planificación'
  if (!estaAprobado(raiz)) return 'planificación: esperando tu aprobación'
  const diario = existsSync(r.diario) ? readFileSync(r.diario, 'utf8').trimEnd().split('\n').filter(l => !l.includes('"actividad"')) : []
  if (diario.at(-1)?.includes('"revision_inicio"')) return 'revisión'
  const plan = cargarPlan(r.plan)
  const estado = cargarEstado(raiz, plan)
  if (plan.goals.every(g => estado.goals[g.id]!.situacion === 'cerrado')) return 'terminado'
  const vigilancia = rutaPersonal(raiz, 'vigilancias')
  if (existsSync(vigilancia)) return JSON.parse(readFileSync(vigilancia, 'utf8')).espera ? 'esperando para seguir' : 'ejecución'
  return ocupado(raiz) ? 'ejecución' : 'listo para empezar'
}
