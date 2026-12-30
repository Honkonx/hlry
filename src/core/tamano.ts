// Cuántas tareas caben en un goal. Los números los pone la persona en los ajustes.
import type { Plan } from './plan.ts'

export type Tamano = { min: number; max: number; largas?: number; corto?: string }

/** El mínimo es solo para los de tipo "goal": lo corto va como "plan" con casillas. */
export function fueraDeTamano(plan: Plan, { min, max, largas = 4, corto = 'juntar' }: Tamano): string[] {
  const consejo = corto === 'plan' ? 'pásalo a "plan"' : 'júntalo con otro o pásalo a "plan"'
  return plan.goals.flatMap(g => {
    const n = g.tareas.length
    if (n > max) return [`${g.id} (${n}, máximo ${max})`]
    const bastan = n >= min || g.tareas.filter(t => t.larga).length >= largas
    return g.tipo === 'goal' && corto !== 'dejar' && !bastan ? [`${g.id} (${n}, mínimo ${min} o ${largas} largas: ${consejo})`] : []
  })
}

export const avisoDeTamano = (fuera: string[]) =>
  fuera.length ? `${fuera.length} goal(s) fuera de tamaño: ${fuera.slice(0, 5).join(', ')}${fuera.length > 5 ? '…' : ''}` : ''
