import type { Estado } from './estado.ts'

export function resumen(estado: Estado): string {
  const tareas = Object.values(estado.tareas)
  const goals = Object.values(estado.goals)
  const cuantos = (lista: { situacion: string }[], s: string) => lista.filter(x => x.situacion === s).length
  return (
    `${cuantos(tareas, 'hecha')} de ${tareas.length} tareas hechas, ${cuantos(tareas, 'bloqueada')} bloqueada(s); ` +
    `${cuantos(goals, 'cerrado')} de ${goals.length} goals cerrados`
  )
}
