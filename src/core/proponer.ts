import { ajuste, tamanoGoal } from './ajustes.ts'
// La IA añade el siguiente goal, solo dentro del permiso que la persona aprobó en el plan.
import { existsSync, readFileSync, renameSync } from 'node:fs'
import { comprobar } from './comprobar.ts'
import { anotar, aprobar, enEspera, estaAprobado, huella, rutaPersonal, rutas } from './estado.ts'
import { escribir } from './exportar.ts'
import { validarPlan, type Comprobacion, type Goal, type Plan } from './plan.ts'
import { avisoDeTamano, fueraDeTamano } from './tamano.ts'

const comprobaciones = (g: Goal): Comprobacion[] => [...g.tareas.flatMap(t => t.comprobacion), ...(g.comprobacion ?? [])]
// Una orden propuesta es una aprobada en la que solo cambian nombres de archivo del
// proyecto: ni opciones nuevas, ni otro código para "-e", ni rutas de fuera.
const RUTA = /^(?!-)(?!.*\.\.)[\w*-]+([./][\w*-]+)+$/
const CITADO = /(['"])[\w-]+(\.[\w-]+)+\1/g
export const forma = (c: Comprobacion): string =>
  JSON.stringify(c.cmd.map((a, i) => (i === 0 ? a : RUTA.test(a) ? '<archivo>' : a.replace(CITADO, '$1<archivo>$1'))))

/** Lo elegido en "hlry config" manda sobre el plan. */
export const maximoNuevos = (raiz: string, plan: Plan): number => Number(ajuste(raiz, 'nuevos') ?? plan.continuacion?.maxGoals ?? 0)

export const cupo = (raiz: string, plan: Plan): number => Math.max(0, maximoNuevos(raiz, plan) - plan.goals.filter(g => g.propuesto).length)

/** Sin elegir: lo que se aprobó con el plan corre; lo que se permitió por ajuste espera. */
export const correNuevos = (raiz: string, plan: Plan): boolean =>
  (ajuste(raiz, 'correr-nuevos') ?? (plan.continuacion && !ajuste(raiz, 'nuevos') ? 'ejecutar' : 'esperar')) === 'ejecutar'

export function dichoNuevos(raiz: string, plan: Plan): string {
  const max = maximoNuevos(raiz, plan)
  if (!max) return ''
  return `la IA puede añadir ${max} goal(s) ${correNuevos(raiz, plan) ? 'que correrán sin que los apruebes' : 'que esperarán tu sí'}`
}

/** Cómo se escribe un goal nuevo; lo lee la IA. */
export const comoProponer = (plan: Plan): string[] => [
  'Escribe el goal en un archivo JSON (fuera de .hlry) y ejecuta `hlry proponer . <archivo>`:',
  '{"id","titulo","tareas":[{"id","titulo","instruccion","comprobacion":[{"cmd":["..."]}]}]}',
  `Las comprobaciones repiten una ya aprobada cambiando solo nombres de archivo (${programas(plan).slice(0, 8).join(' | ')}) y hoy deben fallar.`,
]

/** Para el prompt de cada goal: lo que sobra se propone, no se hace. */
export function invitacion(raiz: string, plan: Plan): string[] {
  const quedan = cupo(raiz, plan)
  if (!quedan) return []
  const despues = correNuevos(raiz, plan) ? 'correrán al terminar los originales' : 'esperarán el sí de la persona'
  return [`Trabajo que descubras y no entre en este goal: no lo hagas aquí; puedes proponer hasta ${quedan} goal(s) nuevos, que ${despues}. ${comoProponer(plan).join(' ')}`]
}

/** Las órdenes que una propuesta puede imitar. */
export const programas = (plan: Plan): string[] => [...new Set(plan.goals.flatMap(comprobaciones).map(c => c.cmd.join(' ')))]

export function proponer(raiz: string, archivo: string): { id: string; quedan: number } {
  const r = rutas(raiz)
  // Un plan cambiado a mano no se vuelve a aprobar por esta vía.
  if (!estaAprobado(raiz)) throw new Error('plan sin aprobar')
  const antes = huella(r.plan)
  const plan = JSON.parse(readFileSync(r.plan, 'utf8')) as Plan
  const tope = maximoNuevos(raiz, plan)
  if (!tope) throw new Error('no se pueden añadir goals: lo permite la persona con "hlry config" (nuevos) o el plan ("continuacion": {"maxGoals": N})')
  if (!cupo(raiz, plan)) throw new Error(`ya se añadieron los ${tope} goals permitidos`)

  const nuevo: Goal = { ...JSON.parse(readFileSync(archivo, 'utf8')), propuesto: true }
  const junto = { ...plan, goals: [...plan.goals, nuevo] }
  const errores = validarPlan(junto, raiz)
  if (errores.length) throw new Error(`goal no válido:\n- ${errores.join('\n- ')}`)

  const medidas = tamanoGoal(raiz)
  const fuera = fueraDeTamano({ ...plan, goals: [nuevo] }, medidas)
  if (medidas.exigir && fuera.length) throw new Error(avisoDeTamano(fuera))

  const aprobadas = new Set(plan.goals.flatMap(comprobaciones).map(forma))
  const ajena = comprobaciones(nuevo).find(c => !aprobadas.has(forma(c)))
  if (ajena) throw new Error(`orden que la persona no aprobó: ${ajena.cmd.join(' ')}\nsolo puedes cambiar los nombres de archivo de: ${programas(plan).join(' | ')}`)

  // Algo que ya pasa no demuestra que el goal haya servido.
  const verde = nuevo.tareas.find(t => comprobar(raiz, t.comprobacion).ok)
  if (verde) throw new Error(`la comprobación de ${verde.id} ya pasa; tiene que fallar antes de trabajar`)

  escribir(r.plan + '.tmp', JSON.stringify(junto, null, 2) + '\n')
  renameSync(r.plan + '.tmp', r.plan)
  aprobar(raiz, correNuevos(raiz, plan) ? enEspera(raiz) : [...enEspera(raiz), nuevo.id])
  seguirVigilando(raiz, antes)
  anotar(raiz, 'goal_propuesto', { goal: nuevo.id, ordenes: comprobaciones(nuevo).map(c => c.cmd.join(' ')) })
  return { id: nuevo.id, quedan: cupo(raiz, junto) }
}

// El cambio es de hlry: sin esto, la vigilancia lo tomaría por manipulación.
function seguirVigilando(raiz: string, antes: string): void {
  const ruta = rutaPersonal(raiz, 'vigilancias')
  if (!existsSync(ruta)) return
  const v = JSON.parse(readFileSync(ruta, 'utf8'))
  for (const [archivo, h] of Object.entries(v.huellas))
    if (h === antes && archivo.replaceAll('\\', '/').endsWith('.hlry/plan.json')) v.huellas[archivo] = huella(rutas(raiz).plan)
  escribir(ruta, JSON.stringify(v))
}
