// Las órdenes de ajuste (modelos, git, config, cola y tablero) y el permiso al lanzar.
import { nodo, preguntaSi, sistema, carpetaDe } from './puente.ts'

export async function elegido($: any): Promise<{ model: string | null; effort: string | null; fuente: string | null } | null> {
  const r = await nodo($, 'cli/hlry.ts', ['modelos', await $.session.cwd(), '--json'])
  try {
    return r.ok ? JSON.parse(r.texto.split('\n').at(-1)!) : null
  } catch {
    return null
  }
}

const OPCIONES = { 'Haiku en high (planes Pro)': 'haiku', 'Sonnet en medium (planes Max o más)': 'sonnet', 'No tocar: lo decide tu Claude Code': 'no-tocar' } as const

export async function preguntarModelos($: any): Promise<string> {
  const etiquetas = Object.keys(OPCIONES)
  const r = await $.ui.ask('hlry: ¿qué modelo usan los subagentes en este proyecto?', etiquetas)
  const eleccion = OPCIONES[r as keyof typeof OPCIONES]
  if (!eleccion) return 'Sin cambios.'
  const hecho = await nodo($, 'cli/hlry.ts', ['modelos', await $.session.cwd(), eleccion])
  return hecho.texto
}

const MODOS = { 'No tocar git': 'no', 'Solo commit; el push lo hago yo': 'commit', 'Commit y push (solo si el repo es privado)': 'subir', 'Preguntarme cada vez': 'preguntar' } as const

export async function preguntarGit($: any): Promise<string> {
  const r = await $.ui.ask('hlry: al cerrar cada goal, ¿qué hago con git en la rama actual?', Object.keys(MODOS))
  const modo = MODOS[r as keyof typeof MODOS]
  if (!modo) return 'Sin cambios.'
  return (await nodo($, 'cli/hlry.ts', ['git', await $.session.cwd(), modo])).texto
}

async function gitDelProyecto($: any): Promise<{ repo?: boolean; modo?: string | null }> {
  const r = await nodo($, 'cli/hlry.ts', ['git', await $.session.cwd(), '--json'])
  try {
    return JSON.parse(r.texto.split('\n').at(-1)!)
  } catch {
    return {}
  }
}

/** Antes de lanzar: elige una vez si falta y, con "preguntar", devuelve lo de esta corrida. */
export async function gitAlLanzar($: any): Promise<string | undefined> {
  let dato = await gitDelProyecto($)
  if (dato.repo && !dato.modo) {
    await preguntarGit($)
    dato = await gitDelProyecto($)
  }
  if (!dato.repo || dato.modo !== 'preguntar') return
  const ahora = Object.keys(MODOS).slice(0, 3)
  const r = await $.ui.ask('hlry: en esta corrida, ¿qué hago con git al cerrar cada goal?', ahora)
  // Sin respuesta, no se toca.
  return MODOS[r as keyof typeof MODOS] ?? 'no'
}

// Otra pestaña, sin quitarle sitio a Claude.
export async function enPestana($: any, titulo: string, orden: string): Promise<boolean> {
  const raiz = await $.session.cwd()
  try {
    const programa = await sistema($, 'cli/hlry.ts')
    // Desde la carpeta de hlry: Windows busca antes en la carpeta actual que en el PATH.
    const r = await $.process.run(['wt.exe', '-w', '0', 'new-tab', '--title', titulo, '-d', raiz, 'node', programa, orden, raiz], { cwd: carpetaDe(programa), timeoutMs: 15_000 })
    return r.exitCode === 0
  } catch {
    return false
  }
}

export async function config($: any, [clave, valor]: string[]): Promise<string> {
  const raiz = await $.session.cwd()
  if (!clave) {
    if (await enPestana($, 'hlry config', 'config')) return 'Ajustes abiertos en una pestaña nueva.'
    return (await nodo($, 'cli/hlry.ts', ['config', raiz, '--una-vez'])).texto
  }
  if (!valor) return 'Escribe también el valor: /hlry config <ajuste> <valor>.'
  const aviso = await nodo($, 'cli/hlry.ts', ['config', raiz, clave, valor, '--explicar'])
  if (aviso.ok && aviso.texto && !(await preguntaSi($, `${clave} = ${valor}: ${aviso.texto} ¿Lo activo?`, 'Sí, activar'))) return 'Sin cambios.'
  const hecho = (await nodo($, 'cli/hlry.ts', ['config', raiz, clave, valor])).texto
  return hecho
}

export async function enCola($: any, [accion = 'ver', dato = '']: string[]): Promise<string> {
  const raiz = await $.session.cwd()
  if (accion !== 'anadir') {
    const r = await nodo($, 'panel/cola.ts', [raiz, accion, dato])
    return r.texto || (await nodo($, 'panel/cola.ts', [raiz, 'ver'])).texto
  }
  if (!dato) return 'Di qué archivo: /hlry cola anadir <plan.json>.'
  const ver = await nodo($, 'panel/cola.ts', [raiz, 'mirar', dato])
  if (!ver.ok) return ver.texto
  const lineas = ver.texto.split('\n')
  const huella = lineas.pop()!.replace('huella:', '')
  if (!(await preguntaSi($, `Encolar es aprobarlo. ¿Lo pongo en la cola?\n${lineas.join('\n')}`, 'Sí, encolar'))) return 'No se encoló nada.'
  return (await nodo($, 'panel/cola.ts', [raiz, 'anadir', dato, huella])).texto
}

/**
 * Antes de lanzar. Solo en modo cuidado hay pregunta; en los demás hlry da el permiso al
 * armar el goal. Devuelve falso si la persona dice que no: sin permiso no trabajaría solo.
 */
export async function permisoAlLanzar($: any): Promise<boolean> {
  const raiz = await $.session.cwd()
  const falta = await nodo($, 'panel/permisos.ts', [raiz, 'falta'])
  if (falta.texto.split('\n').at(-1) !== 'preguntar') return true
  const texto = 'Para trabajar solo, la IA necesita ejecutar órdenes, editar archivos y consultar la web en esta carpeta sin preguntarte. ¿Se lo doy?'
  if (!(await preguntaSi($, texto, 'Sí, dar el permiso'))) return false
  return (await nodo($, 'panel/permisos.ts', [raiz, 'dar'])).ok
}

export async function tablero($: any): Promise<string> {
  if (await enPestana($, 'hlry', 'tablero')) return 'Panel grande abierto en una pestaña nueva (q para cerrarlo).'
  return `No pude abrir la pestaña. Abre otra terminal y ejecuta: hlry tablero "${await $.session.cwd()}"`
}
