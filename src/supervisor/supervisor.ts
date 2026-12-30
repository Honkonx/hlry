// El bucle: elige, manda a la IA, comprueba, evalúa el goal y pasa al siguiente.
import { ajuste, goalAprobado, conLimites } from '../core/ajustes.ts'
import { existsSync, lstatSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Adaptador } from '../adapters/tipos.ts'
import { actualizarCasillas } from '../core/casillas.ts'
import { modoGit } from '../core/ajustes.ts'
import { cerrarEnGit, sinConfirmar, sinSubir, type Visibilidad } from '../core/cierre-git.ts'
import { blindables, tareasDe } from '../core/blindaje.ts'
import { comprobar, huellaTrabajo } from '../core/comprobar.ts'
import { anotar, cargarEstado, estaAprobado, guardarEstado, huella, ignorarEstado, rutas, type Estado, enEspera } from '../core/estado.ts'
import { cargarPlan, type Goal, type Plan, type Tarea } from '../core/plan.ts'
import { tomarCerrojo } from '../core/cerrojo.ts'
import { apartar, commit, esRepo, limpio, prepararRama } from '../core/git.ts'
import { registrar } from '../core/registro.ts'
import { avanzarCola } from '../core/cola.ts'
import { revisarAlLlegar } from '../core/verdes.ts'
import { apuntarLeccion } from '../core/lecciones.ts'
import { contextoArea } from '../core/mapa.ts'
import { aprueba, encargo } from '../core/revisar.ts'
import { usoExcedido } from '../core/uso.ts'
import { prepararAislado, recogerAislado } from './aislar.ts'
import { vista } from '../core/vista.ts'

const PASAJERO = /overloaded|\b(502|503|529)\b|internal server error|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|fetch failed|socket hang up/i

export type Fin = 'completado' | 'con_bloqueos' | 'detenido' | 'tope_de_tiempo' | 'sin_aprobar' | 'manipulado' | 'limite_de_uso' | 'arbol_sucio' | 'cli_no_disponible'
export type Opciones = { raiz: string; adaptador: Adaptador; dormir?: (ms: number) => Promise<void>; avisar?: (texto: string) => void; visibilidad?: Visibilidad }

const esperar = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

function pedido(plan: Plan, goal: Goal, tarea: Tarea, fallo: string, area: string): string {
  return [
    `Objetivo del proyecto: ${plan.objetivo}`,
    `Goal actual: ${goal.titulo}`,
    `Tu tarea (solo esta): ${tarea.titulo}`,
    tarea.instruccion,
    area,
    `Se comprobará con: ${tarea.comprobacion.map(c => c.cmd.join(' ')).join(' ; ')}`,
    'No edites la carpeta .hlry ni los archivos de la comprobación. No uses git: lo maneja el supervisor.',
    tarea.archivos?.length && `Solo puedes escribir en: ${tarea.archivos.join(', ')}`,
    'Trabajas sin supervisión: no esperes respuesta. Si eliges algo que el usuario podría querer cambiar, añade al final una línea "DECISIÓN: ...". Si queda una duda que solo él puede resolver, "PREGUNTA: ...".',
    fallo && `El intento anterior no pasó la comprobación:\n${fallo}`,
  ].filter(Boolean).join('\n\n')
}

export async function correr(opciones: Opciones): Promise<Fin> {
  // Sin aprobación no se toca nada, tampoco el cerrojo.
  if (!estaAprobado(opciones.raiz)) return 'sin_aprobar'
  if (lstatSync(rutas(opciones.raiz).dir).isSymbolicLink()) throw new Error('.hlry es un enlace: no se escribe a través de él')
  const soltar = tomarCerrojo(opciones.raiz)
  try {
    for (;;) {
      const fin = await unPlan(opciones)
      if (fin !== 'completado' || !avanzarCola(opciones.raiz)) return fin
      opciones.avisar?.('plan terminado; sigue el siguiente de la cola')
    }
  } finally {
    soltar()
  }
}

async function unPlan(opciones: Opciones): Promise<Fin> {
  const { raiz } = opciones
  const plan = conLimites(raiz, cargarPlan(rutas(raiz).plan))
  if (!plan.git?.aislar) return ejecutar(opciones)
  if (!esRepo(raiz)) throw new Error('el plan pide git y la carpeta no es un repositorio')
  const dir = prepararAislado(raiz, plan)
  opciones.avisar?.(`copia aislada en ${dir} (rama ${plan.git.rama})`)
  try {
    return await ejecutar({ ...opciones, raiz: dir }, rutas(raiz).parar)
  } finally {
    recogerAislado(raiz, dir, plan)
  }
}

async function ejecutar({ raiz, adaptador, dormir = esperar, avisar = () => {}, visibilidad }: Opciones, pararFuera?: string): Promise<Fin> {
  const r = rutas(raiz)
  const plan = cargarPlan(r.plan)
  const parado = () => existsSync(r.parar) || (pararFuera !== undefined && existsSync(pararFuera))
  ignorarEstado(raiz)
  const huellaPlan = huella(r.plan)
  const estado = cargarEstado(raiz, plan)
  // Con git en el plan se trabaja en una rama propia; no se mezclan cambios ajenos.
  if (plan.git) {
    if (!esRepo(raiz)) throw new Error('el plan pide git y la carpeta no es un repositorio')
    if (!limpio(raiz)) return 'arbol_sucio'
    prepararRama(raiz, plan.git.rama)
  }
  // Sin "git" en el plan vale lo que eligió la persona, en la rama en que está.
  const modo = plan.git ? null : modoGit(raiz)
  let ajenos = modo && modo !== 'no' ? sinConfirmar(raiz) : []
  // Lo que ya tenías sin subir se apunta antes de que la corrida confirme nada.
  const previos = modo && modo !== 'no' && ajuste(raiz, 'previos') !== 'subir' ? sinSubir(raiz) : []
  const inicio = Date.now()
  const restante = () => inicio + plan.limites.horasTotales * 3_600_000 - Date.now()
  let esperas = 0
  /** Por qué el último turno no devolvió respuesta. */
  let corte: Fin = 'limite_de_uso'
  const fallos = new Map<string, string>()
  const huellas = new Map<string, Set<string>>()
  const reabiertos = new Set<string>()

  // Lo propio de la tarea, más lo que protegen las demás y ya existe (una tarea
  // anterior puede tener que crear la prueba que otra protege).
  // Las pruebas que ya existían al empezar, y las que se van demostrando.
  const demostradas = new Set(blindables(raiz, tareasDe(plan.goals), []))
  const protegidosDe = (tarea: Tarea) => {
    const ajenos = [...tareasDe(plan.goals).flatMap(t => t.protege ?? []), ...demostradas].filter(
      p => existsSync(join(raiz, p)) && !tarea.archivos?.includes(p),
    )
    return [...new Set([...(tarea.protege ?? []), ...ajenos])]
  }
  const guardar = () => {
    guardarEstado(raiz, estado)
    // Se sustituye el archivo: si fuera un enlace, no se escribe a través de él.
    rmSync(r.vista, { force: true })
    writeFileSync(r.vista, vista(plan, estado), { flag: 'wx' })
    actualizarCasillas(raiz, plan, estado)
  }
  const terminar = (fin: Fin) => {
    guardar()
    anotar(raiz, 'fin', { fin })
    return fin
  }
  /** Lanza un turno; si hay límite de uso espera y repite sin gastar intento. */
  const turno = async (prompt: string, soloLectura = false, tarea?: Tarea) => {
    let pasajeros = 0
    for (;;) {
      const res = await adaptador.ejecutar({
        raiz,
        prompt,
        soloLectura,
        minutos: plan.limites.minutosPorTurno,
        protegidos: tarea && protegidosDe(tarea),
        archivos: tarea?.archivos,
        permitidos: plan.permitidos,
      })
      if (res.noDisponible) {
        corte = 'cli_no_disponible'
        anotar(raiz, 'cli_no_disponible', { error: res.texto })
        return null
      }
      // Un corte de red o un servidor saturado no es un intento de la tarea.
      if (!res.ok && !res.limite && PASAJERO.test(res.texto) && pasajeros++ < 3 && !parado()) {
        anotar(raiz, 'error_pasajero', { error: res.texto.slice(0, 200) })
        await dormir(Math.max(0, Math.min(30_000, restante())))
        if (!parado() && restante() > 0) continue
      }
      if (!res.limite) return res
      corte = 'limite_de_uso'
      if (++esperas > plan.limites.esperasLimiteMax) return null
      anotar(raiz, 'limite_de_uso', { esperaMin: plan.limites.esperaLimiteMin })
      await dormir(Math.max(0, Math.min(plan.limites.esperaLimiteMin * 60_000, restante())))
      if (parado()) corte = 'detenido'
      else if (restante() <= 0) corte = 'tope_de_tiempo'
      if (corte !== 'limite_de_uso') return null
    }
  }

  anotar(raiz, 'inicio', { adaptador: adaptador.nombre })
  guardar()

  for (;;) {
    if (parado()) return terminar('detenido')
    const tope = usoExcedido(Number(ajuste(raiz, 'uso') ?? plan.limites.usoMaximo))
    if (tope) {
      avisar(`paro: ${tope}`)
      return terminar('limite_de_uso')
    }
    if (restante() < 0) return terminar('tope_de_tiempo')

    const goal = plan.goals.find(
      g => estado.goals[g.id]!.situacion === 'pendiente' && !enEspera(raiz).includes(g.id) && (g.depende ?? []).every(d => estado.goals[d]!.situacion === 'cerrado'),
    )
    if (!goal) {
      if (!plan.goals.every(g => estado.goals[g.id]!.situacion === 'cerrado')) return terminar('con_bloqueos')
      if (!reabrirLoQueFalla()) return terminar('completado')
      continue
    }

    if (!goalAprobado(raiz, goal.id)) {
      avisar(`paro: apruebas de uno en uno y ${goal.id} no está aprobado`)
      return terminar('detenido')
    }
    revisarAlLlegar(raiz, plan, goal)
    const tarea = goal.tareas.find(
      t => estado.tareas[t.id]!.situacion === 'pendiente' && (t.depende ?? []).every(d => estado.tareas[d]!.situacion === 'hecha'),
    )
    if (!tarea) {
      const fin = await evaluarGoal(goal)
      if (fin) return terminar(fin)
      continue
    }

    const t = estado.tareas[tarea.id]!
    t.situacion = 'en_curso'
    guardar()
    const protegidos = protegidosDe(tarea).map(p => [p, huella(join(raiz, p))] as const)
    anotar(raiz, 'tarea_inicio', { tarea: tarea.id, intento: t.intentos + 1 })
    avisar(`${goal.id} ${tarea.id}: ${tarea.titulo} (intento ${t.intentos + 1})`)
    const res = await turno(pedido(plan, goal, tarea, fallos.get(tarea.id) ?? '', contextoArea(raiz, tarea.area)), false, tarea)
    if (!res) {
      t.situacion = 'pendiente'
      return terminar(corte)
    }

    const tocados = protegidos.filter(([p, h]) => huella(join(raiz, p)) !== h).map(([p]) => p)
    if (huella(r.plan) !== huellaPlan) tocados.push('.hlry/plan.json')
    if (tocados.length) {
      t.situacion = 'bloqueada'
      t.motivo = `la IA cambió archivos protegidos: ${tocados.join(', ')}`
      anotar(raiz, 'manipulado', { tarea: tarea.id, archivos: tocados })
      return terminar('manipulado')
    }

    // Aunque la IA diga que falló, o que terminó, manda la comprobación.
    const prueba = comprobar(raiz, tarea.comprobacion)
    // Cortado por la persona: no cuenta como intento fallido.
    if (!prueba.ok && !res.ok && parado()) {
      t.situacion = 'pendiente'
      return terminar('detenido')
    }
    t.intentos += 1
    if (prueba.ok) {
      t.situacion = 'hecha'
      t.evidencia = prueba.resumen
      delete t.motivo
      for (const p of blindables(raiz, [tarea])) demostradas.add(p)
    } else {
      const trabajo = huellaTrabajo(raiz)
      const actual = trabajo === null ? null : `${prueba.salida}\n${trabajo}`
      const vistas = huellas.get(tarea.id) ?? new Set<string>()
      const sinAvance = actual !== null && vistas.has(actual)
      if (actual !== null) huellas.set(tarea.id, vistas.add(actual))
      fallos.set(tarea.id, `${prueba.resumen}\n${prueba.salida}${res.ok ? '' : `\nEl CLI falló: ${res.texto}`}`)
      t.situacion = sinAvance || t.intentos >= plan.limites.intentos ? 'bloqueada' : 'pendiente'
      t.motivo = sinAvance ? `sin avance: ${prueba.resumen}` : prueba.resumen
      t.ultimoFallo = prueba.resumen
    }
    registrar(raiz, tarea.id, res.texto)
    // Primero se guarda: un fallo de git no puede perder lo ya comprobado.
    guardar()
    let version: string | null = null
    try {
      if (plan.git && t.situacion === 'hecha') version = commit(raiz, `hlry ${tarea.id}: ${tarea.titulo}`)
      if (plan.git && t.situacion === 'bloqueada' && apartar(raiz, `hlry ${tarea.id} bloqueada`))
        t.motivo += ' (cambios guardados en git stash)'
    } catch (error) {
      t.situacion = 'bloqueada'
      t.motivo = (error as Error).message
      return terminar('con_bloqueos')
    }
    anotar(raiz, 'tarea_fin', { tarea: tarea.id, situacion: t.situacion, prueba: prueba.resumen, commit: version })
    avisar(`${tarea.id}: ${t.situacion}${t.motivo ? ` — ${t.motivo}` : ''}`)
    guardar()
  }

  // estado.json está en el proyecto: "completado" exige repetir las comprobaciones.
  function reabrirLoQueFalla(): boolean {
    let hubo = false
    for (const goal of plan.goals) {
      const prueba = comprobar(raiz, [...goal.tareas.flatMap(t => t.comprobacion), ...(goal.comprobacion ?? [])])
      if (prueba.ok) continue
      hubo = true
      const g = estado.goals[goal.id]!
      // Se reabre una sola vez; si vuelve a fallar, queda bloqueado.
      g.situacion = reabiertos.has(goal.id) ? 'bloqueado' : 'pendiente'
      if (g.situacion === 'pendiente')
        for (const t of goal.tareas) estado.tareas[t.id] = { situacion: 'pendiente', intentos: 0 }
      g.motivo = `la comprobación final falló: ${prueba.resumen}`
      reabiertos.add(goal.id)
      anotar(raiz, 'goal_reabierto', { goal: goal.id, prueba: prueba.resumen })
    }
    guardar()
    return hubo
  }

  /** Sin tareas elegibles: el programa evalúa el goal y, si se pide, también la IA. */
  async function evaluarGoal(goal: Goal): Promise<Fin | undefined> {
    const g = estado.goals[goal.id]!
    const recordar = () => {
      if (apuntarLeccion(raiz, goal, estado) && plan.git) commit(raiz, `hlry ${goal.id}: lecciones`)
    }
    const bloquear = (motivo: string): undefined => {
      g.situacion = 'bloqueado'
      g.motivo = motivo
      anotar(raiz, 'goal_bloqueado', { goal: goal.id, motivo })
      guardar()
      recordar()
      // Lo que dejó a medias no entra en el commit del siguiente.
      if (modo && modo !== 'no') ajenos = sinConfirmar(raiz)
    }
    if (goal.tareas.some(t => estado.tareas[t.id]!.situacion !== 'hecha')) return bloquear('quedan tareas sin hacer')
    // Se repiten las de cada tarea: una posterior puede haber roto una anterior.
    const todas = [...goal.tareas.flatMap(t => t.comprobacion), ...(goal.comprobacion ?? [])]
    const prueba = comprobar(raiz, todas)
    if (!prueba.ok) return bloquear(`la evaluación del goal falló: ${prueba.resumen}`)
    // Como en "vigilar": lo que pide el revisor se corrige; a la tercera negativa se bloquea.
    for (let rechazos = 0; goal.revision; ) {
      const antes = huellaTrabajo(raiz)
      const res = await turno(encargo(plan, goal), true)
      // Sin revisor, el goal queda pendiente para la próxima corrida.
      if (!res) return corte
      if (huellaTrabajo(raiz) !== antes) return bloquear('el revisor modificó archivos')
      // Sin veredicto claro no se aprueba.
      if (res.ok && aprueba(res.texto)) break
      if (res.ok && rechazos >= 2 && ajuste(raiz, 'revisor') === 'opcional') break
      if (!res.ok || ++rechazos > 2) return bloquear(`la revisión no aprobó: ${res.texto.slice(-600)}`)
      anotar(raiz, 'revision_cambios', { goal: goal.id, ronda: rechazos })
      avisar(`${goal.id}: el revisor pide cambios (ronda ${rechazos} de 2)`)
      const protege = [...new Set(goal.tareas.flatMap(t => t.protege ?? []))]
      const correccion: Tarea = {
        id: goal.id,
        titulo: goal.titulo,
        instruccion: '',
        comprobacion: todas,
        protege,
        // Solo se limita dónde escribir si todas las tareas del goal lo limitan.
        archivos: goal.tareas.every(t => t.archivos?.length) ? [...new Set(goal.tareas.flatMap(t => t.archivos!))] : undefined,
      }
      const vigilados = protegidosDe(correccion).map(p => [p, huella(join(raiz, p))] as const)
      const arreglo = await turno(
        `Objetivo del proyecto: ${plan.objetivo}\n\nUn revisor pide cambios en el goal "${goal.titulo}". Comprueba cada punto y corrige solo lo confirmado, sin tocar las pruebas ni .hlry ni usar git:\n\n${res.texto.slice(-5000)}`,
        false,
        correccion,
      )
      if (!arreglo) return corte
      if (huella(r.plan) !== huellaPlan || vigilados.some(([p, h]) => huella(join(raiz, p)) !== h)) return bloquear('la corrección cambió archivos protegidos')
      const despues = comprobar(raiz, todas)
      if (!despues.ok) return bloquear(`la corrección rompió las comprobaciones: ${despues.resumen}`)
      if (plan.git) commit(raiz, `hlry ${goal.id}: cambios de la revisión`)
    }
    g.situacion = 'cerrado'
    anotar(raiz, 'goal_cerrado', { goal: goal.id, prueba: prueba.resumen })
    guardar()
    recordar()
    const texto = modo ? cerrarEnGit(raiz, { modo, mensaje: `hlry ${goal.id}: ${goal.titulo}`, ajenos, previos, visibilidad }) : ''
    if (texto) {
      anotar(raiz, 'git', { goal: goal.id, texto })
      avisar(texto)
    }
  }
}
