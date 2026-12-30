// Una comprobación que ya pasa antes de trabajar no demuestra nada.
import { existsSync, readFileSync } from 'node:fs'
import { comprobar } from './comprobar.ts'
import { anotar, cargarEstado, huella, rutas } from './estado.ts'
import type { Goal, Plan, Tarea } from './plan.ts'

// Con más tareas que estas, aprobar mira solo el primer goal; el resto, al llegar.
export const MUCHAS = 10
type Avisar = (tarea: string, numero: number, total: number) => void

const grande = (plan: Plan) => plan.goals.reduce((n, g) => n + g.tareas.length, 0) > MUCHAS
// Un aviso solo vale para la misma tarea con la misma comprobación.
const firma = (t: Tarea) => `${t.id} ${JSON.stringify(t.comprobacion)}`

function yaPasan(raiz: string, tareas: Tarea[], avisar?: Avisar, limite = Infinity) {
  const verdes: Tarea[] = []
  const sinTiempo: Tarea[] = []
  tareas.forEach((t, i) => {
    avisar?.(t.id, i + 1, tareas.length)
    const r = comprobar(raiz, t.comprobacion, limite)
    if (r.ok) verdes.push(t)
    else if (r.sinTiempo) sinTiempo.push(t)
  })
  return { verdes, sinTiempo }
}

const pendientes = (raiz: string, plan: Plan, tareas: Tarea[]) => {
  const estado = cargarEstado(raiz, plan)
  return tareas.filter(t => estado.tareas[t.id]!.situacion !== 'hecha')
}

function revisar(raiz: string, plan: Plan, goal: Goal, avisar?: Avisar, limite?: number): string[] {
  const r = yaPasan(raiz, pendientes(raiz, plan, goal.tareas), avisar, limite)
  anotar(raiz, 'revisado', { goal: goal.id, plan: huella(rutas(raiz).plan), verdes: r.verdes.map(firma), sinTiempo: r.sinTiempo.map(firma) })
  return r.verdes.map(t => t.id)
}

/** Al aprobar: tareas pendientes cuya comprobación ya pasa. */
export function verdes(raiz: string, plan: Plan, avisar?: Avisar): string[] {
  if (!grande(plan)) return yaPasan(raiz, pendientes(raiz, plan, plan.goals.flatMap(g => g.tareas)), avisar).verdes.map(t => t.id)
  const estado = cargarEstado(raiz, plan)
  return revisar(raiz, plan, plan.goals.find(g => estado.goals[g.id]!.situacion !== 'cerrado') ?? plan.goals[0]!, avisar)
}

type Revisado = { evento: string; goal: string; plan: string; verdes: string[]; sinTiempo: string[] }

/** Lo último que se vio de cada goal revisado. */
function revisados(raiz: string): Map<string, Revisado> {
  const ruta = rutas(raiz).diario
  const lineas = existsSync(ruta) ? readFileSync(ruta, 'utf8').split('\n') : []
  return new Map(lineas.filter(l => l.includes('"revisado"')).map(l => JSON.parse(l) as Revisado).filter(e => e.evento === 'revisado').map(e => [e.goal, e]))
}

/** Al llegar a un goal de un plan grande, antes de que nadie trabaje en él. */
export function revisarAlLlegar(raiz: string, plan: Plan, goal: Goal, plazoMs = 300_000): void {
  if (!grande(plan) || revisados(raiz).get(goal.id)?.plan === huella(rutas(raiz).plan)) return
  const estado = cargarEstado(raiz, plan)
  if (goal.tareas.some(t => estado.tareas[t.id]!.situacion === 'hecha' || estado.tareas[t.id]!.intentos)) return
  // Cabe en el tiempo de un hook; lo que no dé tiempo se anota como sin comprobar.
  revisar(raiz, plan, goal, undefined, Date.now() + plazoMs)
}

/** Las tareas de este plan que ya pasaban, o que no dio tiempo a comprobar, antes de trabajar. */
export function sinDemostrar(raiz: string, plan: Plan): { verdes: string[]; sinComprobar: string[] } {
  const actuales = new Map(plan.goals.flatMap(g => g.tareas).map(t => [firma(t), t.id]))
  const de = (lista: 'verdes' | 'sinTiempo') => [...revisados(raiz).values()].flatMap(e => e[lista] ?? []).flatMap(f => actuales.get(f) ?? [])
  return { verdes: de('verdes'), sinComprobar: de('sinTiempo') }
}
