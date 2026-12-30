// PreInvocation de agy: contesta "/hlry …" sin pasar por el modelo. Solo vale lo que
// la persona escribió; lo que llegue de un subagente o de otra herramienta se rechaza.
import '../core/entorno.ts'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tienePermisoAgy } from '../core/abrir.ts'
import { rige } from '../core/ajustes.ts'
import { textoReglas } from '../core/instalar.ts'
import { conNode, contestado, lanzar, PEDIR_MENU, pedirTemporizador, recordado, recordar, registro, type Ejecutar, type Pendiente } from './dialogo-agy.ts'

export type { Ejecutar }

const abrirPestana = (titulo: string, orden: string, raiz: string, opciones: string[] = []): boolean =>
  spawnSync('wt.exe', ['-w', '0', 'new-tab', '--title', titulo, '-d', raiz, process.execPath, fileURLToPath(new URL('../cli/hlry.ts', import.meta.url)), orden, raiz, ...opciones], { cwd: homedir(), timeout: 15_000 }).status === 0

// Se contesta a la persona y el modelo no llega a ejecutarse.
const responder = (texto: string) => JSON.stringify({ injectSteps: [{ errorMessage: { userMessage: `\n${texto}` } }], terminationBehavior: 'terminate' })
// La orden sigue hacia el modelo con lo que necesita para cumplirla.
const alModelo = (texto: string) => JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: texto } }] })

// El registro tiene que ser el que agy guarda para esta conversación, y su último
// mensaje ser de la persona y ser este.
function loEscribioLaPersona(casa: string, conversacion: string, transcripcion: string, mensaje: string): string | false {
  try {
    const ultimo = registro(casa, conversacion, transcripcion)?.filter(p => p.type === 'USER_INPUT').at(-1)
    const pedido = /<USER_REQUEST>\r?\n?([\s\S]*?)\r?\n?<\/USER_REQUEST>/.exec(ultimo?.content ?? '')?.[1]
    if (ultimo?.source !== 'USER_EXPLICIT' || pedido?.trim() !== mensaje.trim()) return false
    return ultimo.step_index === undefined ? '' : `${ultimo.step_index}:${ultimo.created_at}`
  } catch {
    return false
  }
}

export function ordenAgy(entrada: string, ejecutar: Ejecutar = conNode, pestana = abrirPestana, casa = join(homedir(), '.gemini')): string {
  return conReglas(entrada, ordenYa(entrada, ejecutar, pestana, casa))
}

// El plugin no carga reglas en cada conversación: se añaden una vez, y solo en proyectos
// con hlry. Se repiten si cambian (por ejemplo, al encender "control").
function conReglas(entrada: string, salida: string): string {
  try {
    if (process.env.HLRY_REVISOR) return salida
    const d = JSON.parse(entrada || '{}')
    const conv = String(d.conversationId ?? '')
    const hecho = JSON.parse(salida)
    if (d.invocationNum !== 0 || !/^[\w-]+$/.test(conv) || conv !== d.rootConversationId || hecho.terminationBehavior) return salida
    const raiz = String(d.workspacePaths?.[0] ?? d.cwd)
    // Instaladas en el proyecto ya las carga agy.
    if (existsSync(join(raiz, '.agents/rules/no-danar.md'))) return salida
    const reglas = textoReglas(raiz)
    if (!reglas || recordado(conv).reglas === reglas) return salida
    recordar(conv, { reglas })
    return JSON.stringify({ ...hecho, injectSteps: [...(hecho.injectSteps ?? []), { systemMessage: { systemMessage: reglas } }] })
  } catch {
    return salida
  }
}

function ordenYa(entrada: string, ejecutar: Ejecutar, pestana: typeof abrirPestana, casa: string): string {
  try {
    if (process.env.HLRY_REVISOR) return '{}'
    const d = JSON.parse(entrada || '{}')
    const respuesta = contestado(d, casa, ejecutar)
    if (respuesta) return alModelo(respuesta)
    if (d.invocationNum !== 0) return '{}'
    const conv = String(d.conversationId ?? '')
    // "/goal hlry": el modo goal de agy, que solo puede iniciar la persona, con las tareas de hlry.
    const enGoal = /^\/goal[ \t]+hlry$/.test(String(d.lastUserInput ?? '').trim())
    const pedido = enGoal ? ['', 'empezar'] : /^[ \t]*\/hlry(?::hlry)?(?:[ \t]+([^\r\n]*))?[ \t]*$/.exec(String(d.lastUserInput ?? '').trim())
    if (!pedido) return sinOrden(d, conv, ejecutar)
    const mensaje = d.conversationId === d.rootConversationId && loEscribioLaPersona(casa, conv, d.transcriptPath, d.lastUserInput)
    if (mensaje === false) return responder('No puedo comprobar que esta orden la escribieras tú. Usa la terminal: hlry <orden>.')
    // Al despertar por un temporizador agy vuelve a presentar el último mensaje: no se repite.
    if (mensaje && recordado(conv).atendido === mensaje) return despertar(d, conv, ejecutar)
    recordar(conv, { atendido: mensaje || undefined, pendiente: undefined, paso: undefined })
    const menu = (tipo: Pendiente['tipo'], args: string[] = []) => (recordar(conv, { pendiente: { tipo, args } }), alModelo(PEDIR_MENU))
    const raiz = String(d.workspacePaths?.[0] ?? d.cwd)
    const [orden = 'tablero', ...resto] = (pedido[1] ?? '').split(/\s+/).filter(Boolean)
    const cli = (args: string[]) => ejecutar('cli/hlry.ts', args, raiz)
    const decir = (args: string[]) => responder(cli(args).texto || 'Hecho.')
    const confirmado = resto.at(-1) === 'si'

    if (orden === 'nuevo') return alModelo(`La persona pide planificar con hlry. Usa la skill planificar con esta idea: ${resto.join(' ') || '(pregúntasela)'}`)
    if (orden === 'aprobar') {
      const extra = resto.includes('--admitir-verdes') ? ['--admitir-verdes'] : []
      if (resto[0] === 'si' || resto[0] === 'texto') return aprobar(resto, raiz, ejecutar)
      const ver = ejecutar('panel/aprobar.ts', [raiz, '--ver'], raiz)
      return ver.ok ? menu('aprobar', extra) : responder(`No hay un plan válido: ${ver.texto}`)
    }
    if (orden === 'empezar' || orden === 'seguir') {
      // En modo cuidado se pregunta antes de dar el permiso; en los demás va con el lanzamiento.
      if (rige(raiz, 'permiso') === 'preguntar' && !tienePermisoAgy(raiz)) return menu('permisos')
      // Como en Claude Code, antes del primer goal se pregunta qué hacer con git.
      const git = cli(['git', raiz, '--json'])
      const dato = git.ok ? JSON.parse(git.texto.split('\n').at(-1) || '{}') : {}
      if (dato.repo && (!dato.modo || dato.modo === 'preguntar')) return menu('empezar')
      recordar(conv, { pausa: undefined })
      const r = lanzar(raiz, ejecutar)
      return r.trabajar ? alModelo(r.texto) : responder(r.texto)
    }
    if (orden === 'parar') {
      recordar(conv, { pausa: undefined })
      const r = cli(['detener', raiz])
      return responder(`${r.texto}\n${cli(['resumen', raiz]).texto}`)
    }
    if (orden === 'tablero') return responder(pestana('hlry', 'tablero', raiz, ['--agy']) ? 'Panel grande abierto en una pestaña nueva (q para cerrarlo).' : cli(['tablero', raiz, '--una-vez', '--agy']).texto)
    // Las preguntas van en una pestaña: ahí contesta la persona, no la IA.
    if (orden === 'biblioteca') return responder(pestana('hlry biblioteca', 'biblioteca', raiz, ['--agy']) ? 'Preguntas de la biblioteca abiertas en una pestaña nueva.' : `Ejecuta en una terminal: hlry biblioteca "${raiz}" --agy`)
    if (orden === 'config') {
      const [clave, valor] = resto
      if (!clave) return responder(pestana('hlry config', 'config', raiz) ? 'Ajustes abiertos en una pestaña nueva.' : cli(['config', raiz, '--una-vez']).texto)
      if (!valor) return responder('Escribe también el valor: /hlry config <ajuste> <valor>.')
      const aviso = cli(['config', raiz, clave, valor, '--explicar'])
      if (aviso.ok && aviso.texto && !confirmado) return menu('config', [clave, valor])
      return decir(['config', raiz, clave, valor])
    }
    if (orden === 'cola') return resto[0] === 'anadir' && resto[1] && resto[2] !== 'si' ? menu('cola', [resto[1]]) : cola(resto, raiz, ejecutar)
    if (orden === 'archivar') {
      if (!confirmado) return menu('archivar')
      return responder(ejecutar('panel/archivar.ts', [raiz, 'ya'], raiz).texto)
    }
    if (orden === 'corregir') return decir(['corregir', raiz, resto.join(' ')])
    if (orden === 'git' && !resto[0]) return menu('git')
    if (orden === 'ayuda') return decir(['ayuda', '--abrir'])
    if (['estado', 'resumen', 'registro', 'diagnostico'].includes(orden)) return decir([orden, raiz])
    if (orden === 'modelos') return responder('En agy los subagentes y sus modelos los maneja agy; hlry no los cambia.')
    if (['git', 'reintentar'].includes(orden)) return decir([orden, raiz, ...resto.slice(0, 1)])
    return decir(['ayuda'])
  } catch (error) {
    return responder(`hlry no pudo ejecutar la orden: ${(error as Error).message}`)
  }
}

// Un mensaje corriente de la persona permite un menú nuevo.
function sinOrden(d: any, conv: string, ejecutar: Ejecutar): string {
  const hecho = despertar(d, conv, ejecutar)
  if (hecho !== '{}' || !/^[\w-]+$/.test(conv) || conv !== d.rootConversationId) return hecho
  if (recordado(conv).contestada) recordar(conv, { contestada: undefined })
  return hecho
}

// Temporizador tras el límite de uso: se sigue solo cuando ya toca.
function despertar(d: any, conv: string, ejecutar: Ejecutar): string {
  if (!/^[\w-]+$/.test(conv) || conv !== d.rootConversationId) return '{}'
  const { pausa } = recordado(conv)
  if (!pausa) return '{}'
  if (Date.now() < pausa) return alModelo(pedirTemporizador(pausa))
  recordar(conv, { pausa: undefined })
  const r = lanzar(String(d.workspacePaths?.[0] ?? d.cwd), ejecutar, true)
  return r.trabajar ? alModelo(r.texto) : '{}'
}

// Sin menú (modo sin pantalla), la persona repite la orden con el código de lo que acaba de ver.
function aprobar(resto: string[], raiz: string, ejecutar: Ejecutar): string {
  const ver = ejecutar('panel/aprobar.ts', [raiz, '--ver'], raiz)
  if (!ver.ok) return responder(`No hay un plan válido: ${ver.texto}`)
  const lineas = ver.texto.split('\n')
  const huella = lineas.pop()!.replace('huella:', '')
  const estado = lineas.pop()!
  const codigo = huella.slice(0, 8)
  if (resto[0] !== 'si') {
    const fin = estado === 'estado:sin-aprobar' ? `Para aprobarlo escribe: /hlry aprobar si ${codigo}` : 'Ya está aprobado. Lánzalo con /hlry empezar.'
    return responder(`${lineas.join('\n')}\n\n${fin}`)
  }
  if (resto[1] !== codigo) return responder('Ese código no es el del plan actual. Míralo otra vez con /hlry aprobar.')
  const extra = resto.includes('--admitir-verdes') ? ['--admitir-verdes'] : []
  const hecho = ejecutar('panel/aprobar.ts', [raiz, `--huella=${huella}`, ...extra], raiz)
  return responder(hecho.ok ? `Plan ${hecho.texto}. Lánzalo con /hlry empezar.` : `No se aprobó: ${hecho.texto}`)
}

function cola([accion = 'ver', dato = '', ...resto]: string[], raiz: string, ejecutar: Ejecutar): string {
  const panel = (...args: string[]) => ejecutar('panel/cola.ts', [raiz, ...args], raiz)
  if (accion !== 'anadir') return responder(panel(accion, dato).texto || panel('ver').texto)
  if (!dato) return responder('Di qué archivo: /hlry cola anadir <plan.json>.')
  const ver = panel('mirar', dato)
  if (!ver.ok) return responder(ver.texto)
  const lineas = ver.texto.split('\n')
  const huella = lineas.pop()!.replace('huella:', '')
  const codigo = huella.slice(0, 8)
  if (resto[0] !== 'si' || resto[1] !== codigo) return responder(`${lineas.join('\n')}\n\nEncolar es aprobarlo. Para hacerlo escribe: /hlry cola anadir ${dato} si ${codigo}`)
  return responder(panel('anadir', dato, huella).texto)
}
