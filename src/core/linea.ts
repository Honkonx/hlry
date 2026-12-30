// Una línea para la statusLine de Claude Code o de agy. Nunca falla: sin datos, no escribe nada.
import { ajuste } from './ajustes.ts'
import { cargarEstado, rutas } from './estado.ts'
import { cargarPlan } from './plan.ts'
import { guardarUso } from './uso.ts'
import { guardarCuota } from './uso-agy.ts'

export function linea(entrada: string): string {
  try {
    const d = JSON.parse(entrada)
    // Solo datos reales, que traen la hora de reinicio: se guardan para poder parar a tiempo.
    if (d.rate_limits?.five_hour?.resets_at) guardarUso(d.rate_limits)
    const agy = d.product === 'antigravity'
    if (agy) guardarCuota(d.quota, d.model?.id)
    const grupo = /claude|gpt/i.test(d.model?.id ?? '') ? '3p' : 'gemini'
    const libre = d.quota?.[`${grupo}-5h`]?.remaining_fraction
    const cinco = agy && typeof libre === 'number' ? (1 - libre) * 100 : d.rate_limits?.five_hour?.used_percentage
    const raiz = d.workspace?.project_dir ?? d.workspace?.current_dir ?? d.cwd
    const plan = cargarPlan(rutas(raiz).plan)
    const estado = cargarEstado(raiz, plan)
    const actual = plan.goals.find(g => estado.goals[g.id]!.situacion === 'pendiente')
    const tareas = actual ? actual.tareas : plan.goals.flatMap(g => g.tareas)
    const hechas = tareas.filter(t => estado.tareas[t.id]!.situacion === 'hecha').length
    const bloqueadas = Object.values(estado.tareas).filter(t => t.situacion === 'bloqueada').length
    const porciento = (etiqueta: string, valor: unknown) => (typeof valor === 'number' ? `${etiqueta} ${Math.round(valor)}%` : '')
    // agy no tiene panel lateral: con "panel si" la lista de goals va bajo la línea.
    const MARCA: Record<string, string> = { cerrado: '[x]', bloqueado: '[~]' }
    const panel = agy && ajuste(raiz, 'panel') === 'si'
      ? plan.goals.slice(0, 12).map(g => `\n  ${MARCA[estado.goals[g.id]!.situacion] ?? (g === actual ? '[>]' : '[ ]')} ${g.id} ${g.titulo} (${g.tareas.filter(t => estado.tareas[t.id]!.situacion === 'hecha').length}/${g.tareas.length})`).join('')
      : ''
    return [
      `hlry ${actual?.id ?? 'fin'} ${hechas}/${tareas.length}`,
      `bloqueadas ${bloqueadas}`,
      porciento('ctx', d.context_window?.used_percentage),
      porciento('5h', cinco),
    ]
      .filter(Boolean)
      .join(' · ') + panel
  } catch {
    return ''
  }
}
