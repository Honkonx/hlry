// Informe en Markdown de una corrida: qué pasó la comprobación, qué no y qué falta.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { correcciones } from './correcciones.ts'
import { cargarEstado, enEspera, rutas } from './estado.ts'
import { cargarPlan } from './plan.ts'
import { resumen } from './resumen.ts'
import { sinDemostrar } from './verdes.ts'

const gasto = (c?: { min: number; usd?: number }) => (c ? ` (${Math.max(1, Math.round(c.min))} min${c.usd ? `, $${c.usd.toFixed(2)}` : ''})` : '')

// Más tiempo sin ninguna señal es que nadie trabajaba (sesión cerrada, goal parado).
const PARADO = 15 * 60_000

/** Lo que el diario dice de cada goal: qué se hizo con git, minutos trabajados y gasto. */
function delDiario(raiz: string) {
  const git = new Map<string, string>()
  let actual: { goal: string; visto: number; ms: number; usd?: number } | undefined
  const coste = new Map<string, { min: number; usd?: number }>()
  if (existsSync(rutas(raiz).diario))
    for (const linea of readFileSync(rutas(raiz).diario, 'utf8').split('\n').filter(Boolean)) {
      const e = JSON.parse(linea)
      if (e.evento === 'git') git.set(e.goal, e.texto)
      const t = Date.parse(e.t)
      if (e.evento === 'goal_inicio' && actual?.goal !== e.goal) actual = { goal: e.goal, visto: t, ms: 0, usd: e.usd }
      if (!actual) continue
      if (t - actual.visto <= PARADO) actual.ms += t - actual.visto
      actual.visto = t
      if (actual.goal === e.goal && (e.evento === 'goal_cerrado' || e.evento === 'goal_bloqueado')) {
        const de = actual
        actual = undefined
        // Otra sesión empieza a contar de cero: una resta negativa no dice nada.
        const usd = e.usd !== undefined && de.usd !== undefined && e.usd >= de.usd ? e.usd - de.usd : undefined
        coste.set(e.goal, { min: de.ms / 60_000, usd })
      }
    }
  return { git, coste }
}

/** Lo que la persona lee al terminar: corto, y lo que le toca hacer. */
export function resumenFinal(raiz: string, desde?: number): string {
  const plan = cargarPlan(rutas(raiz).plan)
  const estado = cargarEstado(raiz, plan)
  const situacion = (id: string) => estado.goals[id]!.situacion
  const { git, coste } = delDiario(raiz)
  // Lo trabajado, no el reloj: entre medias puede haber horas sin nadie.
  const trabajado = [...coste.values()].reduce((s, c) => s + c.min, 0)
  const minutos = desde ? ` · ${Math.max(1, Math.round(trabajado || (Date.now() - desde) / 60000))} min` : ''
  const marca = { cerrado: '✔', bloqueado: '✖', pendiente: '·' } as Record<string, string>
  const goals = plan.goals.filter(g => situacion(g.id) !== 'pendiente').slice(-8).flatMap(g => {
    const mala = g.tareas.find(t => estado.tareas[t.id]!.situacion === 'bloqueada')
    const motivo = mala && (estado.tareas[mala.id]!.motivo ?? estado.tareas[mala.id]!.ultimoFallo)
    return [
      `${marca[situacion(g.id)] ?? '·'} ${g.id} ${g.titulo}${gasto(coste.get(g.id))}${mala ? ` — ${mala.id}: ${(motivo ?? 'bloqueada').slice(0, 120)}` : ''}`,
      ...(git.has(g.id) ? [`    ${git.get(g.id)}`] : []),
      ...(g.probar && situacion(g.id) === 'cerrado' ? [`    para probarlo: ${g.probar.replace(/\s+/g, ' ')}`] : []),
    ]
  })
  const toca: string[] = []
  const faltan = plan.goals.filter(g => situacion(g.id) === 'pendiente').length
  const medidos = [...coste.values()]
  const media = medidos.reduce((s, c) => s + c.min, 0) / (medidos.length || 1)
  const ritmo = medidos.length >= 3 && faltan ? [`Quedan ${faltan} goals; a este ritmo (${Math.max(1, Math.round(media))} min cada uno), unas ${Math.max(1, Math.round((faltan * media) / 60))} h`] : []
  if (plan.goals.some(g => situacion(g.id) === 'bloqueado')) toca.push('mirar lo bloqueado y rehacerlo con /hlry reintentar')
  if (existsSync(join(rutas(raiz).dir, 'preguntas.md'))) toca.push('contestar .hlry/preguntas.md')
  const revisiones = plan.goals.filter(g => existsSync(join(rutas(raiz).dir, 'revisiones', `${g.id}.md`))).map(g => `.hlry/revisiones/${g.id}.md`)
  if (revisiones.length) toca.push(`leer lo que anotó el revisor: ${revisiones.slice(-3).join(', ')}`)
  if (plan.supuestos?.length) toca.push(`revisar ${plan.supuestos.length} supuesto(s) del plan`)
  const { verdes: flojas, sinComprobar } = sinDemostrar(raiz, plan)
  if (sinComprobar.length) toca.push(`mirar a mano lo que no dio tiempo a comprobar antes de trabajar: ${sinComprobar.slice(0, 8).join(', ')}${sinComprobar.length > 8 ? ` y ${sinComprobar.length - 8} más` : ''}`)
  if (flojas.length) toca.push(`reforzar lo que ya pasaba antes de trabajar (no demuestra nada): ${flojas.slice(0, 8).join(', ')}${flojas.length > 8 ? ` y ${flojas.length - 8} más` : ''}`)
  const espera = enEspera(raiz)
  if (espera.length) toca.push(`decidir sobre los goals que propuso la IA (${espera.join(', ')}): /hlry aprobar y /hlry empezar`)
  const sinEntregar = correcciones(raiz).map(c => c.id)
  if (sinEntregar.length) toca.push(`lanzar o planificar tus correcciones pendientes: ${sinEntregar.join(', ')}`)
  toca.push('probar el resultado: que pasen las comprobaciones no lo da por bueno')
  return [`Resumen: ${resumen(estado)}${minutos}`, ...goals, ...ritmo, 'Te toca:', ...toca.map(t => `- ${t}`)].join('\n')
}

export function informe(raiz: string): string {
  const plan = cargarPlan(rutas(raiz).plan)
  const estado = cargarEstado(raiz, plan)
  const tareas = plan.goals.flatMap(g => g.tareas)
  const lista = (situacion: string, detalle: (id: string) => string | undefined) => {
    const filas = tareas
      .filter(t => estado.tareas[t.id]!.situacion === situacion)
      .map(t => `- ${t.id} ${t.titulo}${detalle(t.id) ? `: ${detalle(t.id)}` : ''}`)
    return filas.length ? filas : ['- nada']
  }
  const revisiones = plan.goals.map(g => {
    const e = estado.goals[g.id]!
    const como = g.revision && !e.motivo?.startsWith('sin revisar') ? 'comprobaciones y revisor' : 'comprobaciones'
    return `- ${g.id} ${g.titulo}: ${e.situacion} (${como})${e.motivo ? `. ${e.motivo}` : ''}`
  })
  const { coste } = delDiario(raiz)
  const total = [...coste.values()].reduce<{ min: number; usd: number }>((s, c) => ({ min: s.min + c.min, usd: s.usd + (c.usd ?? 0) }), { min: 0, usd: 0 })
  const tiempos = plan.goals.filter(g => coste.has(g.id)).map(g => `- ${g.id}: ${g.tareas.length} tareas${gasto(coste.get(g.id))}`)
  const anotado = (archivo: string) => {
    const ruta = join(rutas(raiz).dir, archivo)
    return existsSync(ruta) ? readFileSync(ruta, 'utf8').replace(/^# .*\n+/, '').trim() : 'ninguna'
  }
  const veces = new Map<string, number>()
  if (existsSync(rutas(raiz).diario))
    for (const linea of readFileSync(rutas(raiz).diario, 'utf8').split('\n').filter(Boolean)) {
      const e = JSON.parse(linea)
      if (e.evento === 'permiso_negado') veces.set(e.herramienta, (veces.get(e.herramienta) ?? 0) + 1)
    }
  return [
    '# Informe de hlry',
    '',
    `Objetivo: ${plan.objetivo}`,
    resumen(estado),
    '',
    '## Comprobado',
    ...lista('hecha', id => estado.tareas[id]!.evidencia),
    '',
    '## Bloqueado',
    ...lista('bloqueada', id => estado.tareas[id]!.motivo),
    '',
    '## Falta',
    ...lista('pendiente', () => undefined),
    '',
    '## Permisos negados',
    ...(veces.size ? [...veces].map(([h, n]) => `- ${h}${n > 1 ? ` (${n} veces)` : ''}`) : ['- ninguno']),
    '',
    '## Revisión de cada goal',
    ...revisiones,
    '',
    '## Tiempo y gasto',
    ...(tiempos.length ? [...tiempos, `- en total${gasto(total)}`] : ['- sin medir']),
    '',
    '## Decisiones',
    anotado('decisiones.md'),
    '',
    '## Preguntas',
    anotado('preguntas.md'),
    '',
  ].join('\n')
}
