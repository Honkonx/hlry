// Elegir el goal que toca, armar su vigilancia y entregarlo.
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { blindables, tareasDe } from './blindaje.ts'
import { actualizarCasillas } from './casillas.ts'
import { ajuste, goalAprobado, modoGit, conLimites, ayudantesDe } from './ajustes.ts'
import { ramaDeTrabajo, sinConfirmar, sinSubir, type ModoGit } from './cierre-git.ts'
import { ocupado, tomarEstado } from './cerrojo.ts'
import { avanzarCola } from './cola.ts'
import { revisarAlLlegar } from './verdes.ts'
import { contextoArea } from './mapa.ts'
import { escribirEntero } from './seguro.ts'
import { gastado } from './uso.ts'
import { comprobar } from './comprobar.ts'
import { anotar, cargarEstado, enEspera, estaAprobado, guardarEstado, huella, ignorarEstado, registrarProyecto, rutas } from './estado.ts'
import { alCerrar, comandoGoal, delegacion, exportar, pideCambios, promptGoal } from './exportar.ts'
import { invitacion } from './proponer.ts'
import { cargarPlan, cumplida, type Goal, type Plan } from './plan.ts'
import { correcciones } from './correcciones.ts'
import { archivo, guardarVigilancia, hash, huellasDe, type Eleccion, type Motor, type Vigilancia } from './vigilancia.ts'

// Manda lo que pida la persona; si no, el tipo del goal; si no, el plan.
export const motorDe = (raiz: string, plan: Plan, goal: Goal, e: Eleccion): Motor | undefined =>
  e.forzado ?? (ajuste(raiz, 'motor') as Motor | undefined) ?? (goal.tipo === 'plan' ? 'casillas' : goal.tipo === 'goal' ? 'goal' : (plan.flujo?.motor ?? e.defecto))
export type Revisor = (plan: Plan, goal: Goal, quedan?: number) => { aprueba: boolean; texto: string } | null

// estado.json puede venir de fuera o estar escrito a mano: lo cerrado se vuelve a comprobar.
export function reabrir(raiz: string, plan: Plan, limite = Infinity): void {
  const estado = cargarEstado(raiz, plan)
  for (const goal of plan.goals) {
    if (estado.goals[goal.id]!.situacion !== 'cerrado') continue
    const prueba = comprobar(raiz, [...goal.tareas.flatMap(t => t.comprobacion), ...(goal.comprobacion ?? [])], limite)
    // Sin tiempo no se sabe: no se deshace lo cerrado.
    if (prueba.ok || prueba.sinTiempo) continue
    estado.goals[goal.id] = { situacion: 'pendiente', motivo: `la comprobación ya no pasa: ${prueba.resumen}` }
    for (const t of goal.tareas) estado.tareas[t.id] = { situacion: 'pendiente', intentos: 0 }
    anotar(raiz, 'goal_reabierto', { goal: goal.id, prueba: prueba.resumen })
  }
  guardarEstado(raiz, estado)
}

export const siguiente = (raiz: string, plan: Plan) => {
  const e = cargarEstado(raiz, plan)
  const espera = enEspera(raiz)
  return plan.goals.find(g => e.goals[g.id]!.situacion === 'pendiente' && !espera.includes(g.id) && (g.depende ?? []).every(d => cumplida(plan, e, g, d)))
}

type Corrida = Eleccion & { previos?: string[]; cerrados?: number; git?: ModoGit; reintentados?: string[] }

// Un goal que ya pasa no se lanza: se da por hecho y se dice.
export function saltarHechos(raiz: string, plan: Plan, limite: number): number {
  // Con correcciones pendientes hay trabajo aunque las pruebas pasen.
  if (ajuste(raiz, 'hechos') === 'trabajar' || correcciones(raiz).length) return 0
  let saltados = 0
  for (let goal = siguiente(raiz, plan); goal && Date.now() < limite && goalAprobado(raiz, goal.id); goal = siguiente(raiz, plan)) {
    const estado = cargarEstado(raiz, plan)
    if (goal.tareas.some(t => estado.tareas[t.id]!.intentos) || pideCambios(raiz, goal.id) || (goal.revision && ajuste(raiz, 'revisor') !== 'opcional')) break
    revisarAlLlegar(raiz, plan, goal)
    const prueba = comprobar(raiz, [...goal.tareas.flatMap(t => t.comprobacion), ...(goal.comprobacion ?? [])], limite)
    if (!prueba.ok) break
    estado.goals[goal.id] = { situacion: 'cerrado' }
    for (const t of goal.tareas) estado.tareas[t.id] = { ...estado.tareas[t.id]!, situacion: 'hecha', evidencia: 'ya pasaba antes de trabajar' }
    guardarEstado(raiz, estado)
    anotar(raiz, 'goal_ya_hecho', { goal: goal.id })
    saltados++
  }
  if (saltados) actualizarCasillas(raiz, plan, cargarEstado(raiz, plan))
  return saltados
}

export function armar(raiz: string, plan: Plan, goal: Goal, desde: number, sesion?: string, { forzado, defecto, previos, cerrados: llevados, git: contestado, reintentados }: Corrida = {}): string {
  if (!goalAprobado(raiz, goal.id)) throw new Error(`el goal ${goal.id} no está aprobado: apruebas de uno en uno, usa /hlry aprobar`)
  if (ajuste(raiz, 'rama') === 'nueva') {
    const dicho = ramaDeTrabajo(raiz, `plan-${huella(rutas(raiz).plan).slice(0, 8)}`)
    if (dicho) anotar(raiz, 'git', { goal: goal.id, texto: dicho })
  }
  revisarAlLlegar(raiz, plan, goal)
  const estado = cargarEstado(raiz, plan)
  const cerrados = plan.goals.filter(g => estado.goals[g.id]!.situacion === 'cerrado')
  const protegidos = blindables(raiz, tareasDe([...cerrados, goal]), goal.tareas)
  const huellas = { [rutas(raiz).plan]: hash(rutas(raiz).plan), ...huellasDe(raiz, protegidos) }
  // Qué hacer con git se fija al armar, fuera del proyecto: a mitad de goal no se cambia.
  const antes: Vigilancia | null = existsSync(archivo(raiz)) ? JSON.parse(readFileSync(archivo(raiz), 'utf8')) : null
  const mismo = antes?.goal === goal.id && !antes.espera
  // Con "preguntar" vale lo que se contestó al lanzar, y dura toda la cadena.
  const elegido = modoGit(raiz)
  const git = elegido === 'preguntar' ? contestado : (elegido ?? undefined)
  const ajenos = mismo ? antes.ajenos : git && git !== 'no' ? sinConfirmar(raiz) : undefined
  guardarVigilancia(raiz, { goal: goal.id, intentos: 0, desde, huellas, sesion, forzado, defecto, motor: motorDe(raiz, plan, goal, { forzado, defecto }), git, ajenos, previos: previos ?? (git === 'subir' ? sinSubir(raiz) : undefined), cerrados: llevados, reintentados, correcciones: correcciones(raiz).map(c => c.id) })
  exportar(raiz, plan, cargarEstado(raiz, plan), goal.id)
  return entrega(raiz, plan, goal)
}

// Claude Code recorta la salida de un hook hacia los 10.000 caracteres.
function entrega(raiz: string, plan: Plan, goal: Goal): string {
  anotar(raiz, 'goal_inicio', { goal: goal.id, usd: gastado(raiz) })
  const completo = promptGoal(plan, goal, a => contextoArea(raiz, a), ayudantesDe(raiz), [...alCerrar(raiz, goal.id), ...invitacion(raiz, plan)])
  if (completo.length < 7000) return completo
  return [
    `# Goal ${goal.id}: ${goal.titulo}`,
    `Tiene ${goal.tareas.length} tareas. Lee entero .hlry/goals/${goal.id}/prompt.md antes de empezar y cumple su protocolo.`,
    delegacion(ayudantesDe(raiz)),
  ].join('\n\n')
}

export const OCUPADO = 'otra sesión de hlry está comprobando este proyecto; espera a que termine'

export function conEstado<T>(raiz: string, fn: () => T): T {
  if (ocupado(raiz)) throw new Error('"hlry correr" está trabajando en este proyecto: páralo antes')
  const soltar = tomarEstado(raiz)
  if (!soltar) throw new Error(OCUPADO)
  try {
    return fn()
  } finally {
    soltar()
  }
}

/** Quita el "siguiente" ya elegido: el próximo lanzamiento vuelve a escoger. */
export function olvidarEspera(raiz: string): void {
  const ruta = archivo(raiz)
  if (existsSync(ruta) && (JSON.parse(readFileSync(ruta, 'utf8')) as Vigilancia).espera) rmSync(ruta, { force: true })
}

export const vigilar = (raiz: string, forzado?: Motor, defecto?: Motor) => conEstado(raiz, () => vigilarYa(raiz, forzado, defecto))

function vigilarYa(raiz: string, forzado?: Motor, defecto?: Motor, git?: ModoGit): string | null {
  if (!estaAprobado(raiz)) throw new Error('plan sin aprobar')
  ignorarEstado(raiz)
  registrarProyecto(raiz)
  const plan = conLimites(raiz, cargarPlan(rutas(raiz).plan))
  reabrir(raiz, plan, Date.now() + 180_000)
  actualizarCasillas(raiz, plan, cargarEstado(raiz, plan))
  saltarHechos(raiz, plan, Date.now() + 180_000)
  const goal = siguiente(raiz, plan)
  if (goal) return armar(raiz, plan, goal, Date.now(), undefined, { forzado, defecto, git })
  return avanzarCola(raiz) ? vigilarYa(raiz, forzado, defecto, git) : null
}

/** Lo que el panel de Claude Code necesita para lanzar el goal que toca. */
/** "sigue": lo pide la cadena, no la persona; la corrida y su reloj continúan. */
export const empezar = (raiz: string, motor?: Motor, sigue = false, git?: ModoGit) => conEstado(raiz, () => empezarYa(raiz, motor, sigue, git))

function empezarYa(raiz: string, motor?: Motor, sigue = false, git?: ModoGit) {
  if (!estaAprobado(raiz)) throw new Error('plan sin aprobar: usa /hlry aprobar')
  const ruta = archivo(raiz)
  const v: Vigilancia | null = existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')) : null
  // La cadena solo continúa algo que sigue en pie; detenida, la abre la persona.
  if (sigue && (!v?.espera || existsSync(rutas(raiz).parar))) throw new Error('la cadena está detenida: /hlry empezar la abre')
  rmSync(rutas(raiz).parar, { force: true })
  // Lo lanza la persona desde la sesión que sea, también una recién abierta: el
  // goal pasa a ser de esta y el reloj empieza ahora.
  if (v) guardarVigilancia(raiz, { ...v, sesion: undefined })
  if (v?.espera) {
    const plan = conLimites(raiz, cargarPlan(rutas(raiz).plan))
    if (sigue && Date.now() - v.desde > plan.limites.horasTotales * 3_600_000) {
      rmSync(ruta, { force: true })
      contar(raiz, v.goal, 'detenido (tope de horas)', null)
      throw new Error(`se alcanzó el tope de ${plan.limites.horasTotales} h de esta corrida; /hlry empezar abre otra`)
    }
    const corrida = sigue ? { previos: v.previos, cerrados: v.cerrados, git: git ?? v.git, reintentados: v.reintentados } : { git }
    armar(raiz, plan, plan.goals.find(g => g.id === v.espera)!, sigue ? v.desde : Date.now(), undefined, { forzado: motor ?? v.forzado, defecto: 'goal', ...corrida })
    // Lanzado desde Claude Code y sin indicar otra cosa, se usa su "/goal".
  } else if (!vigilarYa(raiz, motor, 'goal', git ?? (sigue ? v?.git : undefined))) {
    const espera = enEspera(raiz)
    if (espera.length) throw new Error(`esperan tu sí los goals que propuso la IA (${espera.join(', ')}): usa /hlry aprobar`)
    return null
  }
  const actual: Vigilancia = JSON.parse(readFileSync(ruta, 'utf8'))
  const goal = conLimites(raiz, cargarPlan(rutas(raiz).plan)).goals.find(g => g.id === actual.goal)!
  const sinGoal = actual.motor === 'casillas' && goal.tipo === 'plan' && !motor && !ajuste(raiz, 'motor')
  return {
    ...(sinGoal ? { aviso: 'es de tipo plan: se trabaja sin /goal' } : {}),
    goal: goal.id,
    titulo: goal.titulo,
    motor: actual.motor ?? 'casillas',
    prompt: `Lee .hlry/goals/${goal.id}/prompt.md entero y cumple sus tareas.`,
    condicion: comandoGoal(goal, Number(ajuste(raiz, 'turnos') ?? 0)).slice('/goal '.length),
  }
}

// Aviso para el panel: qué se cerró, qué viene y si hay que preguntarte antes.
export function contar(raiz: string, cerrado: string, resultado: string, espera: string | null, preguntar = false, pide?: string, reanuda?: number): void {
  escribirEntero(join(rutas(raiz).dir, 'sesion.json'), JSON.stringify({ n: Date.now(), cerrado, resultado, espera, preguntar, pide, reanuda }))
}
