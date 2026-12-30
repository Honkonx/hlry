// Los diálogos de hlry en agy. El modelo abre ask_question, pero el texto y las
// opciones los pone hlry (PreToolUse). La respuesta se lee solo del registro que agy
// guarda de la conversación: lo que llegue por la entrada del gancho no prueba nada.
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { darAgy } from '../core/abrir.ts'
import { rige } from '../core/ajustes.ts'
import { rutas } from '../core/estado.ts'
import { vigilancia } from '../core/vigilar.ts'

export type Ejecutar = (guion: string, args: string[], raiz: string) => { ok: boolean; texto: string }

export const conNode: Ejecutar = (guion, args, raiz) => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL(`../${guion}`, import.meta.url)), ...args], { cwd: raiz, encoding: 'utf8', timeout: 540_000 })
  const ok = r.status === 0
  return { ok, texto: ((ok ? r.stdout : r.stderr || r.stdout) || r.error?.message || '').trim() }
}

export type Pendiente = { tipo: 'aprobar' | 'empezar' | 'git' | 'permisos' | 'archivar' | 'config' | 'cola' | 'seguir' | 'lanzar'; args: string[] }
/** Lo que hlry recuerda de una conversación. */
export type Memoria = { pendiente?: Pendiente; contestada?: boolean; reglas?: string; paso?: number; mostrado?: string; atendido?: string; avisado?: number; pausa?: number }

const archivo = (conv: string) => {
  if (!/^[\w-]+$/.test(conv)) throw new Error('conversación desconocida')
  return join(process.env.HLRY_HOME ?? join(homedir(), '.hlry'), 'agy', `${conv}.json`)
}
export function recordado(conv: string): Memoria {
  try {
    return JSON.parse(readFileSync(archivo(conv), 'utf8'))
  } catch {
    return {}
  }
}
export function recordar(conv: string, cambios: Memoria): void {
  const ruta = archivo(conv)
  mkdirSync(join(ruta, '..'), { recursive: true })
  writeFileSync(ruta, JSON.stringify({ ...recordado(conv), ...cambios }))
}

/** Los pasos del registro, solo si es el que agy guarda para esta conversación. */
export function registro(casa: string, conv: string, transcripcion: string): any[] | null {
  try {
    if (!/^[\w-]+$/.test(conv)) return null
    const suyo = realpathSync.native(transcripcion)
    if (!suyo.startsWith(realpathSync.native(casa) + sep) || !suyo.includes(`${sep}brain${sep}${conv}${sep}.system_generated${sep}`)) return null
    return readFileSync(suyo, 'utf8').trim().split('\n').map(l => JSON.parse(l))
  } catch {
    return null
  }
}

/** Lo que se le dice al modelo para que abra el menú. */
export const PEDIR_MENU = 'hlry: llama ahora a la herramienta ask_question con una sola pregunta (hlry pone el texto y las opciones). No hagas nada antes.'
const contar = (texto: string) => `hlry: ${texto}\nDile a la persona exactamente eso y no hagas nada más.`

/** Entrega el goal que toca para que el modelo lo trabaje. */
export function lanzar(raiz: string, ejecutar: Ejecutar, sigue = false, git?: string): { texto: string; trabajar: boolean } {
  const r = ejecutar('cli/hlry.ts', ['empezar', raiz, '--agy', '--motor', 'casillas', ...(sigue ? ['--sigue'] : []), ...(git ? ['--git', git] : [])], raiz)
  if (!r.ok) return { texto: r.texto, trabajar: false }
  const paso = JSON.parse(r.texto.split('\n').at(-1)!)
  if (!paso) return { texto: 'No queda ningún goal por hacer.', trabajar: false }
  return { texto: `La persona lanzó con hlry el goal ${paso.goal}. Haz esto ahora:\n\n${paso.prompt}`, trabajar: true }
}

const GIT: Record<string, string> = { 'No tocar git': 'no', 'Solo commit; el push lo hago yo': 'commit', 'Commit y push (solo si el repo es privado)': 'subir', 'Preguntarme cada vez': 'preguntar' }
const PREGUNTA_GIT = 'hlry: al cerrar cada goal, ¿qué hago con git en la rama actual?'
const PERMISO = 'agy dejará de pedirte permiso en este proyecto para ejecutar órdenes, editar archivos y consultar la web. ¿Lo doy y lanzo?'

export type Dialogo = { huella?: string; pregunta: string; opciones: string[]; responder: (eleccion: string) => string }

// Las opciones que no hacen nada van primero: un Intro sin mirar no concede nada.
export function dialogo({ tipo, args }: Pendiente, raiz: string, ejecutar: Ejecutar): Dialogo | { error: string } {
  const cli = (...a: string[]) => ejecutar('cli/hlry.ts', a, raiz)
  const siNo = (pregunta: string, si: string, hacer: () => string, no: string): Dialogo => ({ pregunta, opciones: ['No', si], responder: e => contar(e === si ? hacer() : no) })
  if (tipo === 'aprobar') {
    const ver = ejecutar('panel/aprobar.ts', [raiz, '--ver'], raiz)
    if (!ver.ok) return { error: `No hay un plan válido: ${ver.texto}` }
    const lineas = ver.texto.split('\n')
    const huella = lineas.pop()!.replace('huella:', '')
    lineas.pop()
    return { huella, ...siNo(`¿Apruebas este plan? (huella ${huella.slice(0, 8)})\n${lineas.join('\n')}`, 'Sí, aprobar', () => {
      const hecho = ejecutar('panel/aprobar.ts', [raiz, `--huella=${huella}`, ...args], raiz)
      return hecho.ok ? `Plan ${hecho.texto}. Lánzalo con /hlry empezar.` : `No se aprobó: ${hecho.texto}`
    }, 'No se aprobó nada.') }
  }
  // Lo pide la IA con "control" encendido: un solo sí aprueba (si falta) y lanza.
  if (tipo === 'lanzar') {
    const ver = ejecutar('panel/aprobar.ts', [raiz, '--ver'], raiz)
    if (!ver.ok) return { error: `No hay un plan válido: ${ver.texto}` }
    const lineas = ver.texto.split('\n')
    const huella = lineas.pop()!.replace('huella:', '')
    const sinAprobar = lineas.pop() === 'estado:sin-aprobar'
    const rehacer = args[0] === 'rehacer'
    const titulo = `La IA pide ${rehacer ? 'rehacer lo bloqueado y ' : ''}${sinAprobar ? 'aprobar y ' : ''}lanzar este plan. ¿Lo hago? (huella ${huella.slice(0, 8)})`
    // La tarea va al modelo tal cual; solo lo que no arranca se le cuenta a la persona.
    return { huella, pregunta: `${titulo}\n${lineas.join('\n')}`, opciones: ['No', 'Sí, adelante'], responder: e => {
      if (e !== 'Sí, adelante') return contar('La persona no lo aceptó: no insistas.')
      if (rehacer) {
        const r = cli('reintentar', raiz)
        if (!r.ok) return contar(r.texto)
      }
      if (sinAprobar) {
        const hecho = ejecutar('panel/aprobar.ts', [raiz, `--huella=${huella}`], raiz)
        if (!hecho.ok) return contar(`No se aprobó: ${hecho.texto}`)
      }
      // Con "preguntar" elegido, en esta corrida no se toca git: es un solo sí.
      const preguntaGit = JSON.parse(cli('git', raiz, '--json').texto.split('\n').at(-1) || '{}').modo === 'preguntar'
      const r = lanzar(raiz, ejecutar, false, preguntaGit ? 'no' : undefined)
      return r.trabajar ? r.texto : contar(r.texto)
    } }
  }
  if (tipo === 'empezar' || tipo === 'git') {
    // Con "preguntar" ya elegido, al lanzar solo se decide lo de esta corrida.
    const soloHoy = tipo === 'empezar' && JSON.parse(cli('git', raiz, '--json').texto.split('\n').at(-1) || '{}').modo === 'preguntar'
    return {
      pregunta: soloHoy ? 'hlry: en esta corrida, ¿qué hago con git al cerrar cada goal?' : PREGUNTA_GIT,
      opciones: Object.keys(GIT).slice(0, soloHoy ? 3 : 4),
      responder: e => {
        if (!GIT[e]) return contar('Sin cambios.')
        if (!soloHoy) {
          const hecho = cli('git', raiz, GIT[e]!)
          if (tipo === 'git' || !hecho.ok) return contar(hecho.texto)
          if (GIT[e] === 'preguntar') return contar('Te lo preguntaré cada vez. Escribe /hlry empezar.')
        }
        const r = lanzar(raiz, ejecutar, false, soloHoy ? GIT[e] : undefined)
        return r.trabajar ? r.texto : contar(r.texto)
      },
    }
  }
  if (tipo === 'seguir')
    return {
      pregunta: `hlry: ${args[1]} cerrado. ¿Sigo con ${args[0]}?`,
      opciones: ['No, para aquí', 'Sí, sigue'],
      responder: e => {
        if (e !== 'Sí, sigue') return contar('Me detengo aquí. Sigue cuando quieras con /hlry empezar.')
        const r = lanzar(raiz, ejecutar, true)
        return r.trabajar ? r.texto : contar(r.texto)
      },
    }
  // Solo en modo cuidado; en los demás el permiso va con el lanzamiento.
  if (tipo === 'permisos') return { pregunta: PERMISO, opciones: ['No', 'Sí, dar el permiso'], responder: e => {
    if (e !== 'Sí, dar el permiso') return contar('Sin ese permiso el goal no puede trabajar solo: no lancé nada.')
    darAgy(raiz)
    const r = lanzar(raiz, ejecutar)
    return r.trabajar ? r.texto : contar(r.texto)
  } }
  if (tipo === 'archivar')
    return siNo('El plan, su estado y su diario se guardan en .hlry/archivo/ y el proyecto queda sin plan. ¿Lo archivo?', 'Sí, archivar', () => ejecutar('panel/archivar.ts', [raiz, 'ya'], raiz).texto, 'No se archivó nada.')
  if (tipo === 'config') {
    const [clave = '', valor = ''] = args
    const aviso = cli('config', raiz, clave, valor, '--explicar').texto
    return siNo(`${clave} = ${valor}: ${aviso} ¿Lo activo?`, 'Sí, activar', () => cli('config', raiz, clave, valor).texto, 'Sin cambios.')
  }
  const ver = ejecutar('panel/cola.ts', [raiz, 'mirar', args[0]!], raiz)
  if (!ver.ok) return { error: ver.texto }
  const lineas = ver.texto.split('\n')
  const huella = lineas.pop()!.replace('huella:', '')
  return { huella, ...siNo(`Encolar es aprobarlo. ¿Lo pongo en la cola?\n${lineas.join('\n')}`, 'Sí, encolar', () => ejecutar('panel/cola.ts', [raiz, 'anadir', args[0]!, huella], raiz).texto, 'No se encoló nada.') }
}

const sello = (d: Dialogo) => JSON.stringify([d.pregunta, d.opciones, d.huella])
const preguntas = (d: Dialogo) => [{ question: d.pregunta, options: d.opciones }]

/** La IA pide aprobar y lanzar. Devuelve lo que se le contesta: nunca ejecuta nada. */
export function pedir(entrada: any, raiz: string, accion: string): string {
  if (rige(raiz, 'control') !== 'si') return 'el control está apagado. Solo la persona lo enciende (/hlry config control si); si no, ella usa /hlry aprobar y /hlry empezar'
  const conv = String(entrada.conversationId ?? '')
  if (!/^[\w-]+$/.test(conv) || conv !== entrada.rootConversationId) return 'esto solo lo pide la conversación principal'
  if (vigilancia(raiz, conv)) return 'ya hay un goal en marcha'
  if (recordado(conv).contestada) return 'la persona ya contestó ese menú. No lo abras otra vez hasta que ella lo pida de nuevo'
  recordar(conv, { pendiente: { tipo: 'lanzar', args: [accion] }, paso: undefined })
  return `esto no es un fallo, falta que la persona conteste. ${PEDIR_MENU}`
}

/** PreToolUse de ask_question: con un diálogo pendiente, la pregunta es la de hlry. */
export function reescribir(entrada: any, ejecutar: Ejecutar = conNode): string | null {
  const conv = String(entrada.conversationId ?? '')
  const { pendiente } = recordado(conv)
  if (!pendiente) return null
  const d = dialogo(pendiente, String(entrada.workspacePaths?.[0] ?? entrada.cwd), ejecutar)
  if ('error' in d) return JSON.stringify({ decision: 'deny', reason: `hlry: ${d.error}` })
  recordar(conv, { paso: entrada.stepIdx, mostrado: sello(d) })
  return JSON.stringify({ decision: 'allow', overwrite: { questions: preguntas(d) } })
}

// El paso tiene que ser el resultado de un ask_question, con la pregunta cambiada
// por un gancho: la salida de otra herramienta que imite "A1:" no cuenta.
function elegido(pasos: any[], paso: number): string | null {
  const pedido = pasos.find(p => p.step_index === paso - 1)
  const dado = pasos.find(p => p.step_index === paso)
  if (pedido?.source !== 'MODEL' || pedido.tool_calls?.length !== 1 || pedido.tool_calls[0].name !== 'ask_question') return null
  if (dado?.source !== 'MODEL' || dado.type !== 'GENERIC') return null
  const r = /\nA pre-tool hook changed the arguments of this tool call before it ran\. Changed: questions\.\n\n(?:Duration: [^\n]*\n)?A1: ([^\n]*)\s*$/.exec(String(dado.content ?? '').replaceAll('\r\n', '\n'))
  if (r) return r[1]!.trim()
  return /Changed: questions\./.test(String(dado.content ?? '')) ? '' : null
}

/** La respuesta a un diálogo pendiente: lo que se le dice al modelo, o null si no hay. */
export function contestado(entrada: any, casa: string, ejecutar: Ejecutar = conNode): string | null {
  const conv = String(entrada.conversationId ?? '')
  if (!/^[\w-]+$/.test(conv) || conv !== entrada.rootConversationId) return null
  const { pendiente, paso, mostrado } = recordado(conv)
  if (!pendiente || paso === undefined) return null
  const eleccion = elegido(registro(casa, conv, entrada.transcriptPath) ?? [], paso)
  if (eleccion === null) return null
  recordar(conv, { pendiente: undefined, paso: undefined, mostrado: undefined, ...(pendiente.tipo === 'lanzar' ? { contestada: true } : {}) })
  if (!eleccion) return contar('No recibí una respuesta que entienda: no hice nada. Si no viste el menú, usa /hlry aprobar texto.')
  const d = dialogo(pendiente, String(entrada.workspacePaths?.[0] ?? entrada.cwd), ejecutar)
  if ('error' in d) return contar(d.error)
  if (sello(d) !== mostrado) return contar('Lo que se te mostró ha cambiado: no hice nada.')
  return d.responder(eleccion)
}

/** Al parar: pedir un temporizador tras el límite de uso, o preguntar si sigue. */
export function trasParar(raiz: string, conv: string, ahora = Date.now()): string | null {
  let aviso: any
  try {
    aviso = JSON.parse(readFileSync(join(rutas(raiz).dir, 'sesion.json'), 'utf8'))
  } catch {
    return null
  }
  // Cada aviso se atiende una vez, y solo el recién escrito.
  if (ahora - aviso.n > 120_000 || recordado(conv).avisado === aviso.n) return null
  if (aviso.reanuda > ahora) {
    recordar(conv, { avisado: aviso.n, pausa: aviso.reanuda })
    return pedirTemporizador(aviso.reanuda, ahora)
  }
  if (aviso.preguntar && aviso.espera) {
    recordar(conv, { avisado: aviso.n, pendiente: { tipo: 'seguir', args: [aviso.espera, aviso.cerrado] } })
    return PEDIR_MENU
  }
  return null
}

export const pedirTemporizador = (hasta: number, ahora = Date.now()) =>
  `hlry: en pausa por el límite de uso. Llama a la herramienta schedule con DurationSeconds=${Math.ceil((hasta - ahora) / 1000)} y Prompt="hlry: comprobar cuota", y termina el turno.`
