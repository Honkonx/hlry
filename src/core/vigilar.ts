// Encadena goals dentro de una sesión interactiva: al terminar cada turno se
// comprueba el goal en curso y, si pasa, se entrega el siguiente.
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join, relative } from 'node:path'
import { blindables } from './blindaje.ts'
import { actualizarCasillas } from './casillas.ts'
import { ajuste, conLimites, rige } from './ajustes.ts'
import { cerrarEnGit, type Visibilidad } from './cierre-git.ts'
import { informe, resumenFinal } from './informe.ts'
import { ocupado, tomarEstado } from './cerrojo.ts'
import { avanzarCola } from './cola.ts'
import { guardarCopia } from './historial.ts'
import { apuntarLeccion } from './lecciones.ts'
import { escribirEntero } from './seguro.ts'
import { gastado, liberaEn, usoExcedido } from './uso.ts'
import { comprobar } from './comprobar.ts'
import { anotar, cargarEstado, enEspera, estaAprobado, guardarEstado, latido, rutas } from './estado.ts'
import { cargarPlan, type Goal, type Plan } from './plan.ts'
import { entregadas } from './correcciones.ts'
import { comoProponer, cupo } from './proponer.ts'
import { armar, motorDe, OCUPADO, contar, reabrir, saltarHechos, siguiente, type Revisor } from './armar.ts'
import { archivo, guardarVigilancia, hash, huellasDe, type Vigilancia } from './vigilancia.ts'

export { empezar, olvidarEspera, vigilar, type Revisor } from './armar.ts'
export { vigilancia } from './vigilancia.ts'

// Prueba de que alguien aparte miró: un subagente terminó después de pedirle la revisión.
function huboSubagente(raiz: string, goal: string): boolean {
  const ruta = rutas(raiz).diario
  const lineas = existsSync(ruta) ? readFileSync(ruta, 'utf8').split('\n') : []
  const pedida = lineas.findLastIndex(l => l.includes('"revision_pedida"') && l.includes(JSON.stringify(goal)))
  return pedida >= 0 && lineas.slice(pedida + 1).some(l => l.includes('"subagente_fin"'))
}

/** Devuelve a pendiente lo que quedó a medias. Una vez por goal y corrida: la segunda ya no. */
function otraVuelta(raiz: string, plan: Plan, v: Vigilancia): string[] {
  const estado = cargarEstado(raiz, plan)
  const otra = plan.goals.filter(g => estado.goals[g.id]!.situacion === 'bloqueado' && !v.reintentados?.includes(g.id) && (estado.goals[g.id]!.motivo || g.tareas.some(t => estado.tareas[t.id]!.situacion !== 'hecha')))
  for (const g of otra) {
    for (const t of g.tareas)
      if (estado.tareas[t.id]!.situacion !== 'hecha') estado.tareas[t.id] = { situacion: 'pendiente', intentos: 0, ultimoFallo: estado.tareas[t.id]!.ultimoFallo }
    estado.goals[g.id] = { situacion: 'pendiente' }
    anotar(raiz, 'goal_reintentado', { goal: g.id })
  }
  if (!otra.length) return []
  guardarEstado(raiz, estado)
  v.reintentados = [...(v.reintentados ?? []), ...otra.map(g => g.id)]
  guardarVigilancia(raiz, v)
  return v.reintentados
}

function porQueNoCorrio(raiz: string, goal: string): string {
  const linea = readFileSync(rutas(raiz).diario, 'utf8').split('\n').findLast(l => l.includes('"revisor_no_corrio"') && l.includes(JSON.stringify(goal)))
  return linea ? String(JSON.parse(linea).motivo) : 'el revisor no corrió'
}

function pedirSiguiente(raiz: string, plan: Plan, goal: Goal): string {
  return [
    `Goal ${goal.id} comprobado y no quedan más. Objetivo del proyecto: ${plan.objetivo}`,
    `La persona permite añadir ${cupo(raiz, plan)} goal(s). Si el objetivo ya se cumple, no propongas nada y resume el resultado.`,
    'Si falta algo, propón el siguiente goal.',
    ...comoProponer(plan),
  ].join('\n')
}

/** Devuelve el texto con el que la sesión debe seguir, o null para dejarla parar. */
// Aprobando de uno en uno, o una sesión por goal: hlry se detiene y dice qué escribir.
function quePide(raiz: string): string | undefined {
  if (ajuste(raiz, 'aprobar') === 'uno') return 'aprueba el siguiente goal con /hlry aprobar y lánzalo con /hlry empezar'
  if (ajuste(raiz, 'sesiones') === 'nueva') return 'abre una sesión nueva y usa /hlry empezar'
}

export function alParar(...args: Parameters<typeof alPararYa>): string | null {
  const [raiz, , , avisar] = args
  // Sin nada vigilado no se toca el disco.
  if (!existsSync(archivo(raiz))) return null
  const soltar = tomarEstado(raiz)
  if (!soltar) {
    avisar?.(OCUPADO)
    return null
  }
  try {
    const seguir = alPararYa(...args)
    if (!existsSync(rutas(raiz).parar)) return seguir
    rmSync(archivo(raiz), { force: true })
    return null
  } finally {
    soltar()
  }
}

function alPararYa(
  raiz: string,
  ahora = Date.now(),
  sesion?: string,
  avisar: (texto: string) => void = () => {},
  revisar?: Revisor,
  presupuestoSeg = 570,
  informar: (resumen: string) => void = () => {},
  visibilidad?: Visibilidad,
): string | null {
  // El hook se corta a su hora: las comprobaciones tienen que terminar antes.
  const limite = Date.now() + presupuestoSeg * 1000
  const ruta = archivo(raiz)
  if (!existsSync(ruta)) return null
  const soltar = () => rmSync(ruta, { force: true })
  if (existsSync(rutas(raiz).parar)) return soltar(), null
  // "correr" es el dueño mientras esté vivo.
  if (ocupado(raiz)) return null
  latido(raiz)
  const v: Vigilancia = JSON.parse(readFileSync(ruta, 'utf8'))
  // El goal es de la primera sesión que para; otra en la misma carpeta no lo toca.
  if (sesion && v.sesion && v.sesion !== sesion) return null
  if (sesion && !v.sesion) {
    v.sesion = sesion
    guardarVigilancia(raiz, v)
  }
  // Cerrado y a la espera del siguiente: no se exige nada todavía.
  if (v.espera) return null
  const resumirYa = () => {
    // El informe completo, con la evidencia, queda al lado del resumen.
    escribirEntero(join(rutas(raiz).dir, 'informe.md'), informe(raiz))
    const texto = `${resumenFinal(raiz, v.desde)}\nInforme completo: .hlry/informe.md`
    escribirEntero(join(rutas(raiz).dir, 'resumen.md'), texto + '\n')
    try {
      guardarCopia(raiz)
    } catch {}
    informar(texto)
  }
  // El panel tiene que enterarse para quitar el /goal: sin tope de turnos seguiría solo.
  const parado = (motivo: string) => contar(raiz, v.goal, `detenido (${motivo})`, null)
  const tocados = Object.entries(v.huellas).filter(([p, h]) => hash(p) !== h).map(([p]) => relative(raiz, p).replaceAll('\\', '/'))
  if (!estaAprobado(raiz) || tocados.length) {
    anotar(raiz, 'manipulado', { goal: v.goal, archivos: tocados })
    avisar(`vigilancia detenida: ${tocados.length ? `cambiaron archivos protegidos (${tocados.join(', ')})` : 'el plan ya no está aprobado'}`)
    parado("cambiaron archivos protegidos o el plan")
    return soltar(), null
  }
  const plan = conLimites(raiz, cargarPlan(rutas(raiz).plan))
  if (ahora - v.desde > plan.limites.horasTotales * 3_600_000) {
    avisar('vigilancia detenida: se alcanzó el tope de horas')
    parado('tope de horas')
    return resumirYa(), soltar(), null
  }
  const tope = usoExcedido(Number(ajuste(raiz, 'uso') ?? plan.limites.usoMaximo), ahora, ajuste(raiz, 'sinuso') === 'seguir' ? undefined : v.desde)
  if (tope) {
    avisar(`vigilancia detenida: ${tope}`)
    const vuelve = rige(raiz, 'reanudar') === 'si' ? liberaEn(Number(ajuste(raiz, 'uso') ?? plan.limites.usoMaximo), ahora) : undefined
    if (vuelve) {
      // Se conserva la corrida: su reloj y sus topes siguen valiendo al volver.
      guardarVigilancia(raiz, { ...v, espera: v.goal })
      contar(raiz, v.goal, `en pausa (${tope})`, null, false, undefined, vuelve + 60_000)
      return resumirYa(), null
    }
    parado(tope)
    return resumirYa(), soltar(), null
  }
  // Ya se pidió el siguiente goal: o lo propusieron, o se termina.
  if (v.pedido) {
    const propuesto = siguiente(raiz, plan)
    // Nada que correr: o no propuso, o lo propuesto espera a la persona.
    if (!propuesto) return contar(raiz, v.goal, 'cerrado', null), resumirYa(), soltar(), null
    const encadenar = ajuste(raiz, 'encadenar') ?? plan.flujo?.encadenar
    const pide = quePide(raiz)
    if (pide || motorDe(raiz, plan, propuesto, v) === 'goal' || encadenar === 'preguntar') {
      guardarVigilancia(raiz, { ...v, pedido: false, espera: propuesto.id })
      if (pide) informar(`Goal ${v.goal} cerrado. Ahora ${pide}.`)
      contar(raiz, v.goal, 'cerrado', propuesto.id, encadenar === 'preguntar', pide)
      return null
    }
    return `Sigue con el goal propuesto.\n\n${armar(raiz, plan, propuesto, v.desde, v.sesion, v)}`
  }
  const goal = plan.goals.find(g => g.id === v.goal)!
  const estado = cargarEstado(raiz, plan)
  // Cada turno solo se comprueba lo pendiente; lo que ya pasa queda marcado.
  let avance = false
  let fallo: ReturnType<typeof comprobar> | undefined
  for (const t of goal.tareas) {
    if (estado.tareas[t.id]!.situacion === 'hecha') continue
    const r = comprobar(raiz, t.comprobacion, limite)
    if (r.sinTiempo) {
      // No es un fallo de la tarea: no le gasta un intento.
      fallo ??= r
      break
    }
    if (r.ok) {
      estado.tareas[t.id]!.situacion = 'hecha'
      estado.tareas[t.id]!.evidencia = r.resumen
      avance = true
      // Lo que acaba de demostrar esta tarea ya no se toca.
      const nuevas = blindables(raiz, [t, ...goal.tareas.filter(o => o !== t).map(o => ({ ...o, comprobacion: [] }))], goal.tareas)
      for (const [p, h] of Object.entries(huellasDe(raiz, nuevas))) v.huellas[p] ??= h
      // Se guarda sobre la marcha por si algo corta el hook.
      guardarEstado(raiz, estado)
    } else {
      fallo ??= r
      estado.tareas[t.id]!.intentos += 1
      estado.tareas[t.id]!.ultimoFallo = r.resumen
    }
  }
  // Con todo marcado se repite entero: algo hecho antes pudo romperse.
  const prueba = fallo ?? comprobar(raiz, [...goal.tareas.flatMap(t => t.comprobacion), ...(goal.comprobacion ?? [])], limite)
  guardarEstado(raiz, estado)
  actualizarCasillas(raiz, plan, estado)
  guardarVigilancia(raiz, v)
  if (!prueba.ok) {
    v.sinTiempo = prueba.sinTiempo ? (v.sinTiempo ?? 0) + 1 : 0
    v.intentos = avance ? 0 : v.intentos + (prueba.sinTiempo ? 0 : 1)
    if (v.intentos < plan.limites.intentos && v.sinTiempo < 10) {
      guardarVigilancia(raiz, v)
      const faltan = goal.tareas.filter(t => estado.tareas[t.id]!.situacion !== 'hecha')
      return [
        `El goal ${goal.id} aún no pasa: faltan ${faltan.length} de ${goal.tareas.length} tareas (${faltan.slice(0, 10).map(t => t.id).join(', ')}).`,
        `Intentos sin avance: ${v.intentos} de ${plan.limites.intentos}.`,
        ...(prueba.sinTiempo ? [`Las comprobaciones no caben en ${presupuestoSeg} s: hazlas más rápidas o avisa de que hay que dividir el goal.`] : []),
        prueba.resumen,
        prueba.salida.slice(-3000),
      ].join('\n')
    }
  }
  // Las pruebas pasan, pero antes de cerrar otra mirada busca lo que no cubren.
  let cierra = prueba.ok
  let sinRevisar = ''
  if (prueba.ok && goal.revision) {
    const quedan = limite - Date.now()
    if (revisar && quedan < Math.min(90_000, presupuestoSeg * 500) && (v.sinTiempo ?? 0) < 3) {
      guardarVigilancia(raiz, { ...v, sinTiempo: (v.sinTiempo ?? 0) + 1 })
      return `Las comprobaciones del goal ${goal.id} pasan, pero no quedó tiempo para revisarlo. Termina tu turno otra vez.`
    }
    anotar(raiz, 'revision_inicio', { goal: goal.id })
    const veredicto = revisar?.(plan, goal, quedan)
    anotar(raiz, 'revision_fin', { goal: goal.id })
    if (veredicto && !veredicto.aprueba) {
      v.rechazos = (v.rechazos ?? 0) + 1
      if (v.rechazos <= 2) {
        guardarVigilancia(raiz, v)
        return `El revisor de hlry pide cambios en el goal ${goal.id}. Comprueba cada punto y corrige lo confirmado, sin tocar las comprobaciones:\n\n${veredicto.texto.slice(-5000)}`
      }
      // Las pruebas pasan: con "revisor opcional" lo pendiente queda escrito y no bloquea.
      if (ajuste(raiz, 'revisor') === 'opcional') anotar(raiz, 'revision_observaciones', { goal: goal.id })
      else cierra = false
    } else if (!veredicto && v.revisado && !huboSubagente(raiz, goal.id)) {
      // Las pruebas pasan: que el revisor no pueda correr no detiene nada, salvo que la persona lo exija.
      if (ajuste(raiz, 'revisor') === 'exigir') cierra = false
      else sinRevisar = `sin revisar: ${porQueNoCorrio(raiz, goal.id)}`
      anotar(raiz, 'sin_revision', { goal: goal.id })
    } else if (!veredicto && !v.revisado) {
      // Sin revisor propio disponible solo se puede pedir.
      guardarVigilancia(raiz, { ...v, revisado: true })
      anotar(raiz, 'revision_pedida', { goal: goal.id })
      return [
        `Las comprobaciones del goal ${goal.id} pasan. Antes de cerrarlo, pide una revisión de solo lectura a un subagente:`,
        `que busque fallos que las pruebas no cubran en: ${goal.tareas.slice(0, 20).map(t => t.titulo).join('; ')}.`,
        'Comprueba lo que encuentre y corrige lo confirmado, sin tocar las comprobaciones.',
      ].join('\n')
    }
  }
  if (existsSync(rutas(raiz).parar)) return soltar(), null
  estado.goals[goal.id]!.situacion = cierra ? 'cerrado' : 'bloqueado'
  if (cierra && sinRevisar) estado.goals[goal.id]!.motivo = sinRevisar
  // Distingue lo que no pasa de lo que solo paró la revisión: cambia qué se reintenta y qué puede seguir.
  if (!prueba.ok) estado.goals[goal.id]!.motivo = `la comprobación no pasa: ${prueba.resumen}`
  for (const t of goal.tareas)
    if (cierra) estado.tareas[t.id]!.situacion = 'hecha'
    else if (estado.tareas[t.id]!.situacion !== 'hecha') estado.tareas[t.id]!.situacion = 'bloqueada'
  guardarEstado(raiz, estado)
  actualizarCasillas(raiz, plan, estado)
  anotar(raiz, cierra ? 'goal_cerrado' : 'goal_bloqueado', { goal: goal.id, prueba: prueba.resumen, usd: gastado(raiz) })
  const porRevisor = !cierra && prueba.ok
  avisar(`goal ${goal.id} ${cierra ? 'cerrado' : 'bloqueado'}${porRevisor ? `: las comprobaciones pasan, lo detuvo la revisión (.hlry/revisiones/${goal.id}.md). Tras verla, /hlry reintentar` : ''}`)
  if (cierra && sinRevisar) avisar(`goal ${goal.id}: ${sinRevisar}`)
  apuntarLeccion(raiz, goal, estado)
  if (cierra) {
    entregadas(raiz, v.correcciones ?? [], goal.id)
    if (goal.probar) avisar(`para probar ${goal.id}: ${goal.probar.replace(/\s+/g, ' ')}`)
  }
  if (cierra && v.git) {
    const texto = cerrarEnGit(raiz, { modo: v.git, mensaje: `hlry ${goal.id}: ${goal.titulo}`, ajenos: v.ajenos, previos: ajuste(raiz, 'previos') === 'subir' ? [] : v.previos, visibilidad })
    if (texto) anotar(raiz, 'git', { goal: goal.id, texto })
  }
  // Antes de dar por terminado, lo cerrado tiene que seguir pasando.
  if (cierra) v.cerrados = (v.cerrados ?? 0) + 1
  saltarHechos(raiz, plan, limite)
  if (!siguiente(raiz, plan)) reabrir(raiz, plan, limite)
  const modo = ajuste(raiz, 'encadenar') ?? goal.alTerminar ?? plan.flujo?.encadenar ?? 'seguido'
  // Sin nada más que correr, lo que quedó a medias tiene una segunda vuelta.
  const repetidos = !siguiente(raiz, plan) && modo === 'seguido' ? otraVuelta(raiz, plan, v) : []
  const otro = siguiente(raiz, plan)
  const resultado = cierra ? 'cerrado' : 'bloqueado'
  // Con "/goal" lo lanza el panel; preguntando, lo lanzas tú. En ambos casos se espera.
  const pide = quePide(raiz)
  const pausa = (p: Plan, g: Goal) => Boolean(pide) || motorDe(raiz, p, g, v) === 'goal' || modo === 'preguntar'
  const terminar = (espera: string | null = null) => {
    if (!espera) resumirYa()
    else if (pide) informar(`Goal ${goal.id} ${resultado}. Ahora ${pide}.`)
    contar(raiz, goal.id, resultado, espera, modo === 'preguntar', espera ? pide : undefined)
    return null
  }
  const seguidos = Number(ajuste(raiz, 'seguidos') ?? 0)
  const lleno = seguidos > 0 && (v.cerrados ?? 0) >= seguidos
  if (!otro) {
    // Solo sobre terreno firme: con un goal bloqueado no se proponen más.
    const espera = enEspera(raiz)
    const todo = Object.entries(cargarEstado(raiz, plan).goals).every(([id, g]) => g.situacion === 'cerrado' || espera.includes(id))
    // Lo que la persona puso en cola va antes que lo que la IA quiera proponer.
    if (todo && !espera.length && !lleno && modo !== 'parar' && avanzarCola(raiz)) {
      const nuevo = conLimites(raiz, cargarPlan(rutas(raiz).plan))
      const primero = siguiente(raiz, nuevo)!
      if (pausa(nuevo, primero)) return guardarVigilancia(raiz, { ...v, espera: primero.id }), terminar(primero.id)
      return `Plan terminado. Sigue con el siguiente de la cola.\n\n${armar(raiz, nuevo, primero, v.desde, v.sesion, v)}`
    }
    if (!todo || espera.length || lleno || !cupo(raiz, plan) || modo === 'parar') return soltar(), terminar()
    guardarVigilancia(raiz, { ...v, pedido: true })
    return pedirSiguiente(raiz, plan, goal)
  }
  if (modo === 'parar') return soltar(), terminar()
  if (lleno) {
    avisar(`vigilancia detenida: ${seguidos} goals seguidos`)
    informar(`Parado tras ${seguidos} goal(s). Revisa y sigue con /hlry empezar.`)
    parado(`tope de ${seguidos} goals seguidos`)
    return resumirYa(), soltar(), null
  }
  if (pausa(plan, otro)) return guardarVigilancia(raiz, { ...v, espera: otro.id }), terminar(otro.id)
  const vuelta = repetidos.includes(otro.id) ? `Segunda vuelta para ${otro.id}: la primera quedó a medias, prueba otro enfoque.` : 'Sigue con el siguiente.'
  return `Goal ${goal.id} ${cierra ? 'comprobado' : 'bloqueado'}. ${vuelta}\n\n${armar(raiz, plan, otro, v.desde, v.sesion, v)}`
}
