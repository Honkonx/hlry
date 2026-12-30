// Vista Markdown con casillas, generada del plan y el estado (no se edita a mano).
import type { Estado } from './estado.ts'
import type { Plan } from './plan.ts'

const celda = (s: string) => s.replace(/\r?\n/g, ' ').replaceAll('|', '\\|')

/** porTarea: la columna Meta lleva el id de la tarea, que no cambia al reordenar. */
export function vista(plan: Plan, estado: Estado, porTarea = false): string {
  const lineas = [`# Plan: ${celda(plan.objetivo)}`, '', 'Generado por hlry. No editar.', '']
  plan.goals.forEach((goal, i) => {
    const cerrado = estado.goals[goal.id]?.situacion === 'cerrado'
    lineas.push(`## F${i + 1} — ${celda(goal.titulo)} \`[${cerrado ? 'x' : ' '}]\``, '')
    lineas.push('| Meta | Entregable | Criterio verificable | Esfuerzo | Hecho | Listo |', '|---|---|---|---|---|---|')
    const notas: string[] = []
    goal.tareas.forEach((tarea, j) => {
      const id = porTarea ? tarea.id : `F${i + 1}.${j + 1}`
      const t = estado.tareas[tarea.id]
      const marca = t?.situacion === 'hecha' ? 'x' : t?.situacion === 'bloqueada' ? '~' : ' '
      const criterio = tarea.comprobacion.map(c => c.cmd.join(' ')).join('; ')
      lineas.push(`| ${id} | ${celda(tarea.titulo)} | ${celda(criterio)} | M | [${marca}] | [${marca === 'x' ? 'x' : ' '}] |`)
      if (t?.evidencia) notas.push(`Evidencia ${id}: ${celda(t.evidencia)}`)
      if (t?.motivo) notas.push(`Bloqueo ${id}: ${celda(t.motivo)}`)
    })
    lineas.push('', ...notas, '')
  })
  return lineas.join('\n')
}
