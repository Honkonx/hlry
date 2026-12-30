// Aprobar y confirmar antes de lanzar. Todo sí sale de un diálogo que contesta la persona.
import { atom, read, update } from 'claude-code'

import { conAvance, negado, nodo, preguntaSi } from './puente.ts'

// Las huellas que la persona confirmó en este panel; vive en la sesión, no en disco.
const vistoBueno = atom({ plugin: 'hlry', key: 'aprobadas' } as const, [] as string[])

// Lo que se enseña y la huella exacta de ese plan.
async function verPlan($: any): Promise<{ error: string } | { error: null; texto: string; huella: string; aprobado: boolean }> {
  const ver = await nodo($, 'panel/aprobar.ts', [await $.session.cwd(), '--ver'])
  if (!ver.ok) return { error: ver.texto }
  const lineas = ver.texto.split('\n')
  // La última línea es la huella de lo que se enseña: solo eso se puede aprobar.
  const huella = lineas.pop()!.replace('huella:', '')
  const estado = lineas.at(-1)?.startsWith('estado:') ? lineas.pop()! : ''
  return { error: null, texto: lineas.join('\n'), huella, aprobado: estado !== 'estado:sin-aprobar' }
}

// Lo confirmado en este panel se recuerda también al reabrir la sesión.
async function llave($: any, huella: string): Promise<string> {
  return `visto:${await $.session.cwd()}:${huella}`
}
async function recordar($: any, huella: string): Promise<void> {
  await update($, vistoBueno, previas => [...previas, huella])
  try {
    await $.store.set(await llave($, huella), true)
  } catch {}
}
async function yaVisto($: any, huella: string): Promise<boolean> {
  if ((await read($, vistoBueno)).includes(huella)) return true
  try {
    return (await $.store.get(await llave($, huella))) === true
  } catch {
    return false
  }
}

/** Aprueba lo ya confirmado. Devuelve el motivo si no se pudo. */
async function fijar($: any, huella: string, extra: string[] = []): Promise<{ ok: boolean; texto: string }> {
  $.ui.toast('hlry: comprobando que las tareas fallen antes de trabajar…')
  const hecho = await conAvance($, 'panel/aprobar.ts', [await $.session.cwd(), `--huella=${huella}`, ...extra])
  if (hecho.ok) await recordar($, huella)
  return hecho
}

export async function aprobar($: any, admitir: boolean): Promise<string> {
  const ver = await verPlan($)
  if (ver.error !== null) return `No hay un plan válido: ${ver.error}`
  if (!(await preguntaSi($, `¿Apruebas este plan?\n${ver.texto}`, 'Sí, aprobar'))) return negado('No se aprobó nada.')
  const hecho = await fijar($, ver.huella, admitir ? ['--admitir-verdes'] : [])
  return hecho.ok ? `Plan ${hecho.texto}. Lánzalo con /hlry empezar.` : `No se aprobó: ${hecho.texto}`
}

// Git va dicho en la ventana de aprobar y lanzar, para que sea una sola.
async function gitDeLaVentana($: any): Promise<{ dicho: string; git?: 'no' }> {
  const modo = await modoGit($)
  const elegido = modo && modo !== 'preguntar'
  return { dicho: `Git ${elegido ? `al cerrar cada goal: ${modo}` : 'en esta corrida no se toca'}.`, git: modo === 'preguntar' ? 'no' : undefined }
}

/**
 * Antes de lanzar. Un plan sin aprobar se aprueba y se lanza con un solo sí; uno aprobado
 * fuera de este panel (terminal, otra sesión o falsificado) se enseña y se confirma.
 * "freno" es el motivo si no se lanza; "pedido", que ya no hay que preguntar nada más.
 */
export async function frenoAlLanzar($: any): Promise<{ freno: string | null; pedido?: { git?: 'no' } }> {
  const ver = await verPlan($)
  if (ver.error !== null) return { freno: `No hay un plan válido: ${ver.error}` }
  if (!ver.aprobado) {
    const { dicho, git } = await gitDeLaVentana($)
    if (!(await preguntaSi($, `¿Apruebo este plan y lo lanzo?\n${dicho}\n${ver.texto}`, 'Sí, adelante'))) return { freno: negado('No se lanzó nada.') }
    const hecho = await fijar($, ver.huella)
    return hecho.ok ? { freno: null, pedido: { git } } : { freno: `No se aprobó: ${hecho.texto}` }
  }
  if (await yaVisto($, ver.huella)) return { freno: null }
  if (!(await preguntaSi($, `Este plan (huella ${ver.huella.slice(0, 12)}) no lo aprobaste en este panel. ¿Lo lanzo?\n${ver.texto}`, 'Sí, lanzar'))) return { freno: negado('No se lanzó nada.') }
  await recordar($, ver.huella)
  return { freno: null }
}

async function controlEncendido($: any): Promise<boolean> {
  const r = await nodo($, 'cli/hlry.ts', ['config', await $.session.cwd(), '--json'])
  try {
    return r.ok && JSON.parse(r.texto.split('\n').at(-1)!).control === 'si'
  } catch {
    return false
  }
}

async function modoGit($: any): Promise<string | null> {
  const r = await nodo($, 'cli/hlry.ts', ['git', await $.session.cwd(), '--json'])
  try {
    return JSON.parse(r.texto.split('\n').at(-1)!).modo ?? null
  } catch {
    return null
  }
}

/**
 * La IA pide aprobar y lanzar (o rehacer lo bloqueado y lanzar). Solo con el ajuste
 * "control" encendido, y siempre con la persona contestando en la ventana.
 */
export async function pedidoPorLaIA($: any, accion: string): Promise<{ lanzar: boolean; pregunto: boolean; texto: string; git?: 'no' }> {
  let pregunto = false
  const no = (texto: string) => ({ lanzar: false, pregunto, texto })
  if (!(await controlEncendido($))) return no('El control está apagado. Solo la persona lo enciende (/hlry config control si); si no, ella usa /hlry aprobar y /hlry empezar.')
  const ver = await verPlan($)
  if (ver.error !== null) return no(`No hay un plan válido: ${ver.error}`)
  const rehacer = accion === 'rehacer'
  const titulo = `La IA pide ${rehacer ? 'rehacer lo bloqueado y ' : ''}${ver.aprobado ? '' : 'aprobar y '}lanzar este plan. ¿Lo hago?`
  // Todo lo que habría preguntado al lanzar va dicho en esta única ventana.
  const { dicho, git } = await gitDeLaVentana($)
  pregunto = true
  if (!(await preguntaSi($, `${titulo}\n${dicho}\n${ver.texto}`, 'Sí, adelante'))) return no(negado('La persona no lo aceptó: no insistas.'))
  if (rehacer) {
    const r = await nodo($, 'cli/hlry.ts', ['reintentar', await $.session.cwd()])
    if (!r.ok) return no(r.texto)
  }
  if (ver.aprobado) await recordar($, ver.huella)
  else {
    const hecho = await fijar($, ver.huella)
    if (!hecho.ok) return no(`No se aprobó: ${hecho.texto}`)
  }
  return { lanzar: true, pregunto, git, texto: 'La persona aceptó. El goal se lanza al terminar este turno: termina ya, sin empezar las tareas.' }
}
