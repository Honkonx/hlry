// Devuelve a pendiente lo bloqueado: un goal, una tarea o todo lo que se atascó.
import { ocupado, tomarEstado } from './cerrojo.ts'
import { anotar, cargarEstado, guardarEstado, rutas } from './estado.ts'
import { cargarPlan } from './plan.ts'
import { olvidarEspera } from './vigilar.ts'

export function reintentar(raiz: string, id?: string): string[] {
  const plan = cargarPlan(rutas(raiz).plan)
  if (ocupado(raiz)) throw new Error('"hlry correr" está trabajando en este proyecto: páralo antes')
  const soltar = tomarEstado(raiz)
  if (!soltar) throw new Error('otra sesión de hlry está comprobando este proyecto; espera a que termine')
  try {
    const estado = cargarEstado(raiz, plan)
    const elegidos = id
      ? plan.goals.filter(g => g.id === id || g.tareas.some(t => t.id === id))
      : plan.goals.filter(g => estado.goals[g.id]!.situacion === 'bloqueado')
    if (!elegidos.length) throw new Error(id ? `no existe el goal ni la tarea ${id}` : 'no hay ningún goal bloqueado')
    for (const goal of elegidos) {
      // Nombrando una tarea solo se rehace esa; con el goal, las que no se terminaron.
      for (const t of goal.tareas)
        if (t.id === id || (t.id !== id && estado.tareas[t.id]!.situacion !== 'hecha' && !goal.tareas.some(o => o.id === id)))
          estado.tareas[t.id] = { situacion: 'pendiente', intentos: 0 }
      estado.goals[goal.id] = { situacion: 'pendiente' }
      anotar(raiz, 'reintento', { goal: goal.id, tarea: id })
    }
    guardarEstado(raiz, estado)
    // Un siguiente ya elegido no puede adelantarse a lo que se acaba de reabrir.
    olvidarEspera(raiz)
    return elegidos.map(g => g.id)
  } finally {
    soltar()
  }
}
