// Lo que la persona lee antes de aprobar o lanzar un plan.
import { lstatSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ajuste, modoGit, MODOS_GIT_DICHOS } from './ajustes.ts'
import { enEspera, ignorarEstado, rutas } from './estado.ts'
import { dichoNuevos } from './proponer.ts'
import { explicar } from './explicar.ts'
import { tamanoGoal } from './ajustes.ts'
import type { Plan } from './plan.ts'
import { plano } from './plano.ts'
import { MUCHAS } from './verdes.ts'

// Claude Code rechaza preguntas de unos 2000 caracteres: se deja sitio a la cabecera.
export const CABE = 1800
const DETALLE = 'aprobacion-detalle.md'

const corto = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const palabra = (a: string) => (/^[\w./:=@-]+$/.test(a) ? a : JSON.stringify(a))
const orden = (cmd: string[]) => cmd.map(palabra).join(' ')

const ordenesDe = (plan: Plan) => plan.goals.flatMap(g => [...g.tareas.flatMap(t => t.comprobacion), ...(g.comprobacion ?? [])].map(c => c.cmd))
const tareasDe = (plan: Plan) => plan.goals.reduce((n, g) => n + g.tareas.length, 0)

const INTERPRETE = /(^|[\\/])(node|python\d?|py|deno|bun)(\.exe)?$/i
const GUION = /\.([cm]?[jt]s|py)$/i

// Se enseña lo que hará con git, venga de donde venga: un proyecto puede traerlo puesto.
const cabecera = (plan: Plan, git: string, nuevos: string) => [
  ...(git ? [git] : []),
  `Motor ${plan.flujo?.motor ?? 'goal'}, al terminar: ${plan.flujo?.encadenar ?? 'seguido'}${nuevos ? `, ${nuevos}` : ''}`,
  ...(plan.permitidos?.length ? [`Sin preguntar: ${plan.permitidos.map(plano).join(' | ')}`] : []),
]
const SUPUESTO = 'Supuesto por la IA (no lo dijiste; si no es así, responde No):'
const avisos = (plan: Plan, raiz: string) => explicar(plan, tamanoGoal(raiz)).slice(0, 3).map(a => `aviso: ${corto(plano(a), 160)}`)

// Lo que propuso la IA y todavía no tiene tu sí.
function esperando(plan: Plan, raiz: string): string[] {
  const ids = enEspera(raiz)
  const goals = plan.goals.filter(g => ids.includes(g.id))
  return goals.length ? [`Añadidos por la IA, esperan tu sí: ${goals.map(g => plano(`${g.id} ${g.titulo}`)).join('; ')}`] : []
}

function completo(plan: Plan, git: string, raiz: string): string {
  return [
    plano(plan.objetivo),
    `${plan.goals.length} goal(s): ${plan.goals.map(g => plano(`${g.id} ${g.titulo}`)).join('; ')}`,
    ...cabecera(plan, git, dichoNuevos(raiz, plan)),
    ...esperando(plan, raiz),
    ...(plan.supuestos?.length ? [SUPUESTO, ...plan.supuestos.map(s => `- ${plano(s)}`)] : []),
    'Se ejecutarán en tu equipo:',
    ...new Set(ordenesDe(plan).map(orden)),
    ...avisos(plan, raiz),
  ].join('\n')
}

// Qué programas se van a ejecutar y cuántas veces, empezando por los más raros.
function programas(plan: Plan): string {
  const veces = new Map<string, number>()
  for (const cmd of ordenesDe(plan)) {
    const guion = INTERPRETE.test(cmd[0]!) ? cmd.findIndex((a, i) => i > 0 && GUION.test(a)) : -1
    // Del código escrito en la propia orden se enseña el principio.
    const nombre = plano(guion > 0 ? `${palabra(cmd[0]!)} ${palabra(cmd[guion]!)}` : orden(cmd.slice(0, /^-[ecp]$/.test(cmd[1] ?? '') ? 3 : 2)))
    veces.set(nombre, (veces.get(nombre) ?? 0) + 1)
  }
  return [...veces].sort((a, b) => a[1] - b[1]).map(([nombre, n]) => `${corto(nombre, 60)} (×${n})`).join(' | ')
}

/**
 * El resumen que la persona lee antes de decidir. Lo completo se escribe siempre
 * en .hlry/aprobacion-detalle.md: el plan ya se acordó en la conversación.
 */
export function textoAprobacion(raiz: string, plan: Plan): string {
  const modo = modoGit(raiz)
  const git = modo && modo !== 'no' ? `Git al cerrar cada goal: ${MODOS_GIT_DICHOS[modo]}` : ''
  // Un enlace traído por el proyecto no puede llevar la escritura a otro sitio.
  if (lstatSync(rutas(raiz).dir).isSymbolicLink()) throw new Error('.hlry es un enlace: no se escribe a través de él')
  ignorarEstado(raiz)
  const porTarea = plan.goals.flatMap(g => g.tareas.flatMap(t => t.comprobacion.map(c => `${g.id} ${t.id}: ${orden(c.cmd)}`)))
  const destino = join(rutas(raiz).dir, DETALLE)
  rmSync(destino, { force: true })
  writeFileSync(destino, `${completo(plan, git, raiz)}\n\n## Orden por tarea\n${porTarea.join('\n')}\n`, { flag: 'wx' })

  const [motor = '', permisos = ''] = cabecera(plan, '', dichoNuevos(raiz, plan))
  const supuestos = plan.supuestos ?? []
  const aviso = explicar(plan, tamanoGoal(raiz))[0]
  const sinGoal = ajuste(raiz, 'motor') ? [] : plan.goals.filter(g => g.tipo === 'plan').map(g => g.id)
  return corto([
    corto(plano(plan.objetivo), 200),
    `${plan.goals.length} goal(s), ${tareasDe(plan)} tarea(s), hasta ${plan.limites.horasTotales} h. Todo el detalle: .hlry/${DETALLE}`,
    corto(plan.goals.map(g => plano(`${g.id} ${g.titulo}`)).join('; '), 250),
    git,
    motor,
    sinGoal.length ? corto(`Van sin /goal (tipo plan): ${plano(sinGoal.join(', '))}`, 120) : '',
    corto(esperando(plan, raiz)[0] ?? '', 250),
    permisos.length > 250 ? `${corto(permisos, 250)} (${plan.permitidos!.length} en total)` : permisos,
    ...(supuestos.length ? [SUPUESTO, ...supuestos.slice(0, 2).map(s => corto(`- ${plano(s)}`, 120))] : []),
    supuestos.length > 2 ? `… y ${supuestos.length - 2} supuesto(s) más en el archivo` : '',
    `Ejecutará en tu equipo: ${corto(programas(plan), 250)}`,
    tareasDe(plan) > MUCHAS ? 'Ahora solo se comprueba el primer goal; los demás, al llegar a cada uno.' : '',
    aviso ? `aviso: ${corto(plano(aviso), 140)}` : '',
  ].filter(Boolean).join('\n'), CABE)
}
