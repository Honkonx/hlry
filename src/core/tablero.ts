// Panel grande para una pestaña aparte: solo lee.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cola } from './cola.ts'
import { cargarEstado, rutas } from './estado.ts'
import { fase } from './fase.ts'
import { RAIZ_HLRY } from './instalar.ts'
import { cargarPlan, type Goal } from './plan.ts'
import { archivoDeUso } from './uso.ts'

export type Vista = { ancho?: number; alto?: number; color?: boolean }

const TONOS = { verde: 32, amarillo: 33, rojo: 31, cian: 36, magenta: 35, tenue: 90, fuerte: 1 }
type Tono = keyof typeof TONOS
/** Trozo de una línea: el color se aplica después de medir y recortar. */
type Trozo = [texto: string, tono?: Tono]

const leer = (ruta: string) => (existsSync(ruta) ? readFileSync(ruta, 'utf8') : '')
// Se puede leer justo mientras otro proceso escribe: lo que no se entiende, se salta.
const json = (texto: string): any => {
  try {
    return JSON.parse(texto)
  } catch {
    return null
  }
}
// Lo que viene del plan o de una salida no puede mandar códigos a la terminal.
const plano = (s: unknown) => String(s).replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]+/g, ' ')
// Emojis e ideogramas ocupan dos celdas en la terminal; las marcas combinadas, ninguna.
const celdas = (c: string) => (/[\p{M}\u200b-\u200f]/u.test(c) ? 0 : /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u.test(c) ? 2 : 1)
const medir = (letras: string[]) => letras.reduce((n, c) => n + celdas(c), 0)
const barra = (parte: number, total: number, ancho: number, tono: Tono): Trozo[] => {
  const llenas = total ? Math.max(0, Math.min(ancho, Math.round((parte / total) * ancho))) : 0
  return [['█'.repeat(llenas), tono], ['░'.repeat(ancho - llenas), 'tenue']]
}

// Con muchos goals se enseña una ventana alrededor del actual; el resto se cuenta.
const VENTANA = 4
const TAREAS = 12

/** Una frase de qué trata el goal: la primera de su contexto, o los títulos de sus tareas. */
function deQueTrata(g: Goal): string {
  const contexto = g.contexto?.trim()
  return contexto ? contexto.split(/(?<=[.!?])\s/)[0]! : g.tareas.slice(0, 3).map(t => t.titulo).join(' · ')
}

const falta = (segundos: number) => {
  const m = Math.max(0, Math.round(segundos / 60))
  return m >= 1440 ? `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h` : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`
}

function uso(ahora: number, ancho: number): Trozo[][] {
  const texto = leer(archivoDeUso())
  if (!texto) return [[[process.env.HLRY_HERRAMIENTA === 'agy' ? 'pidiendo la cuota a agy…' : 'sin dato de uso: instala con --barra y abre una sesión', 'tenue']]]
  const u = json(texto)
  if (!u) return [[['dato de uso ilegible, se reintenta', 'tenue']]]
  const fila = (nombre: string, pct: number | undefined, reinicia?: number): Trozo[] => {
    if (typeof pct !== 'number') return [[`${nombre}: ?`, 'tenue']]
    const tono: Tono = pct >= 90 ? 'rojo' : pct >= 70 ? 'amarillo' : 'verde'
    return [
      [`${nombre}: ${Math.round(pct)}%`.padEnd(13), tono],
      ...barra(pct, 100, Math.min(30, Math.max(8, ancho - 42)), tono),
      [!reinicia ? '' : reinicia * 1000 > ahora ? `  reinicia en ${falta(reinicia - ahora / 1000)}` : '  ya se reinició', 'tenue'],
    ]
  }
  return [fila('5 h', u.horas5, u.reinicia5), fila('semana', u.semana, u.reiniciaSemana), [[`dato de hace ${falta((ahora - u.t) / 1000)}${ahora - u.t > 30 * 60_000 ? ' (dato viejo)' : ''}`, ahora - u.t > 30 * 60_000 ? 'amarillo' : 'tenue']]]
}

const TONO_FASE = (f: string): Tono => (f === 'ejecución' ? 'verde' : f === 'revisión' ? 'magenta' : f === 'terminado' ? 'cian' : 'amarillo')

export function tablero(raiz: string, ahora = Date.now(), { ancho = 90, alto = Infinity, color = false }: Vista = {}): string {
  const w = Math.max(40, Math.min(ancho, 100))
  const dentro = w - 4
  const pintar = (texto: string, tono?: Tono) => (color && tono && texto ? `\x1b[${TONOS[tono]}m${texto}\x1b[0m` : texto)
  const linea = (trozos: Trozo[]) => {
    let libre = dentro
    let s = ''
    for (const [bruto, tono] of trozos) {
      let letras = [...plano(bruto)]
      if (medir(letras) > libre) {
        while (letras.length && medir(letras) > libre - 1) letras.pop()
        letras = libre > 0 ? [...letras, '…'] : []
      }
      libre -= medir(letras)
      s += pintar(letras.join(''), tono)
    }
    return `${pintar('│', 'tenue')} ${s}${' '.repeat(libre)} ${pintar('│', 'tenue')}`
  }
  const caja = (titulo: string, filas: Trozo[][]) => [
    pintar('╭─ ', 'tenue') + pintar(titulo, 'fuerte') + pintar(` ${'─'.repeat(Math.max(0, w - titulo.length - 5))}╮`, 'tenue'),
    ...filas.map(linea),
    pintar(`╰${'─'.repeat(w - 2)}╯`, 'tenue'),
  ]

  const version = JSON.parse(readFileSync(join(RAIZ_HLRY, 'package.json'), 'utf8')).version
  const enQue = fase(raiz)
  const salida = caja(`hlry ${version}`, [
    [['● ', TONO_FASE(enQue)], [enQue, TONO_FASE(enQue)], [`   ${new Date(ahora).toTimeString().slice(0, 8)}`, 'tenue']],
    [[raiz, 'tenue']],
  ])
  salida.push(...caja(process.env.HLRY_HERRAMIENTA === 'agy' ? 'agy' : 'Claude', uso(ahora, dentro)))

  const r = rutas(raiz)
  if (!existsSync(r.plan)) salida.push(...caja('Plan', [[['Todavía no hay plan. Créalo con /hlry nuevo', 'amarillo']]]))
  else {
    const plan = cargarPlan(r.plan)
    const estado = cargarEstado(raiz, plan)
    const hecha = (id: string) => estado.tareas[id]!.situacion === 'hecha'
    const tareas = plan.goals.flatMap(g => g.tareas)
    const hechas = tareas.filter(t => hecha(t.id)).length
    const actual = plan.goals.find(g => estado.goals[g.id]!.situacion === 'pendiente' && (g.depende ?? []).every(d => estado.goals[d]!.situacion === 'cerrado'))
    salida.push(
      ...caja('Objetivo', [
        [[plan.objetivo]],
        [...barra(hechas, tareas.length, Math.max(10, dentro - 22), 'verde'), [`  ${hechas} de ${tareas.length} tareas`, 'fuerte']],
        [[`motor ${plan.flujo?.motor ?? 'goal'} · al terminar un goal: ${plan.flujo?.encadenar ?? 'seguido'}`, 'tenue']],
      ]),
    )
    const deGoal = (g: Goal): Trozo[] => {
      const s = estado.goals[g.id]!.situacion
      const [marca, tono]: [string, Tono] = s === 'cerrado' ? ['✔', 'verde'] : s === 'bloqueado' ? ['✖', 'rojo'] : g === actual ? ['▶', 'cian'] : ['·', 'tenue']
      const n = g.tareas.filter(t => hecha(t.id)).length
      return [[`${marca} `, tono], [`${g.id.slice(0, 5).padEnd(5)} `, tono], ...barra(n, g.tareas.length, 10, tono), [` ${n}/${g.tareas.length}  `, 'tenue'], [g.titulo, g === actual ? 'fuerte' : undefined]]
    }
    const filas: Trozo[][] = []
    // Sin goal actual, la ventana queda en el primero que no está cerrado.
    const centro = Math.max(0, plan.goals.indexOf(actual ?? plan.goals.find(g => estado.goals[g.id]!.situacion !== 'cerrado') ?? plan.goals.at(-1)!))
    const primero = Math.max(0, Math.min(centro - 1, plan.goals.length - VENTANA))
    if (plan.goals.length > VENTANA) {
      const cuantos = (s: string) => plan.goals.filter(g => estado.goals[g.id]!.situacion === s).length
      filas.push([[`${plan.goals.length} goals: ${cuantos('cerrado')} cerrados, ${cuantos('bloqueado')} bloqueados, ${cuantos('pendiente')} pendientes · se ven del ${primero + 1} al ${primero + VENTANA}`, 'tenue']])
    }
    for (const g of plan.goals.slice(primero, primero + VENTANA)) {
      filas.push(deGoal(g), [[`      ${deQueTrata(g)}`, 'tenue']])
      if (g !== actual) continue
      // Las tareas que se ven empiezan por la primera sin hacer.
      const sinHacer = Math.max(0, g.tareas.findIndex(x => !hecha(x.id)))
      const desdeTarea = Math.max(0, Math.min(sinHacer - 1, g.tareas.length - TAREAS))
      let fallos = 0
      for (const t of g.tareas.slice(desdeTarea, desdeTarea + TAREAS)) {
        const e = estado.tareas[t.id]!
        filas.push([[hecha(t.id) ? '    ✔ ' : '    ○ ', hecha(t.id) ? 'verde' : 'tenue'], [t.titulo]])
        if (!hecha(t.id) && e.ultimoFallo && fallos++ < 2) filas.push([[`      intento ${e.intentos}: ${e.ultimoFallo}`, 'rojo']])
      }
      if (g.tareas.length > TAREAS) filas.push([[`    … y ${g.tareas.length - TAREAS} tareas más`, 'tenue']])
    }
    salida.push(...caja('Goals', filas))
  }

  const enCola = cola(raiz)
  if (enCola.length) salida.push(...caja('En cola', [...enCola.slice(0, 3).map((c, i): Trozo[] => [[`${i + 1}. ${c.objetivo}`]]), ...(enCola.length > 3 ? [[[`… y ${enCola.length - 3} más`, 'tenue']] as Trozo[]] : [])]))
  const preguntas = leer(join(r.dir, 'preguntas.md')).split('\n').filter(l => l.startsWith('| P-'))
  if (preguntas.length) salida.push(...caja('Preguntas para ti', preguntas.slice(-4).map(p => [[p.split('|').slice(4).join('|').replace(/\|\s*$/, '').replaceAll('\\|', '|').trim(), 'amarillo']])))
  const diario = leer(r.diario).trimEnd().split('\n').map(json).filter(d => typeof d?.evento === 'string' && d.evento !== 'actividad').slice(-5)
  if (diario.length)
    salida.push(
      ...caja('Últimos hechos', diario.map(d => {
        const tono: Tono | undefined = /bloque|manipulado|fallo/.test(d.evento) ? 'rojo' : /cerrado|hecha/.test(d.evento) ? 'verde' : undefined
        return [[`${new Date(d.t).toTimeString().slice(0, 5)}  `, 'tenue'], [`${d.evento.replaceAll('_', ' ')} ${d.goal ?? d.tarea ?? ''}`, tono]]
      })),
    )
  // Sin desplazamiento: lo que no cabe se avisa en la última línea.
  if (salida.length > alto) return [...salida.slice(0, Math.max(0, alto - 1)), pintar('… agranda la ventana para ver el resto', 'tenue')].join('\n')
  return salida.join('\n')
}
