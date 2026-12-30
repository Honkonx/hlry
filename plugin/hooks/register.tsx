import type { Register } from 'claude-code'

import { aprobar, frenoAlLanzar, pedidoPorLaIA } from './aprobacion.ts'
import { dibujar } from './dibujo.tsx'
import { biblioteca } from './biblioteca.ts'
import { config, elegido, enCola, gitAlLanzar, permisoAlLanzar, preguntarGit, preguntarModelos, tablero } from './elecciones.ts'
import { anotar, mensaje, nodo, preguntaSi, sistema, carpetaDe } from './puente.ts'
import { prohibida } from './ordenes-prohibidas.ts'
import { cargar, PANEL } from './vista.ts'
export { prohibida }
// Texto de las reglas de hlry para este proyecto; vacío sin plan o con kit-agents.
let reglas = ''
async function leerReglas($: any): Promise<void> {
  const r = await nodo($, 'cli/hlry.ts', ['reglas', await $.session.cwd()])
  reglas = r.ok ? r.texto : ''
}

// Solo lo que lanzó esta sesión se encadena desde esta sesión.
let activo: { goal: string; motor: string } | null = null
let visto = 0
let ocupado = false

// Lo que la persona eligió para la pantalla.
let pantalla: { franja?: string; panel?: string; avisos?: string } = {}

// Aviso fuera de Claude Code, para cuando no estás mirando.
async function notificar($: any, texto: string): Promise<void> {
  if (pantalla.avisos === 'no') return
  try {
    await $.ui.notify(texto, { title: 'hlry' })
  } catch {}
}
let usoVisto = 0
/** Hora a la que seguir solo tras el límite de uso; 0 si no hay pausa. */
let reanudaEn = 0
async function reanudar($: any): Promise<void> {
  if (!reanudaEn || Date.now() < reanudaEn) return
  reanudaEn = 0
  await arrancar($, undefined, true)
}
async function apuntarUso($: any, ventanas: readonly { kind: string; percentUsed: number; resetsAt?: string }[] = [], usd?: number): Promise<void> {
  const limites = Object.fromEntries(ventanas.map(v => [v.kind, { used_percentage: v.percentUsed, resets_at: v.resetsAt ? Date.parse(v.resetsAt) / 1000 : undefined }]))
  if (!('five_hour' in limites || 'seven_day' in limites || usd !== undefined) || Date.now() - usoVisto < 30_000) return
  if (usd !== undefined) Object.assign(limites, { usd, proyecto: await $.session.cwd() })
  usoVisto = Date.now()
  try {
    const programa = await sistema($, 'panel/uso.ts')
    await $.process.run(['node', programa, JSON.stringify(limites)], { cwd: carpetaDe(programa), timeoutMs: 15_000 })
  } catch {}
}
async function leerPantalla($: any): Promise<void> {
  try {
    const r = await nodo($, 'cli/hlry.ts', ['config', await $.session.cwd(), '--json'])
    pantalla = JSON.parse(r.texto.split('\n').at(-1)!)
  } catch {}
}

let preparando = false
// Una ventana por mensaje de la persona: contestada, la IA no vuelve a abrirla.
let contestada = false

// "pedido": lo lanzó el sí de la ventana que pidió la IA; no se abre ninguna otra.
async function arrancar($: any, motor?: string, sigue = false, pedido?: { git?: 'no' }): Promise<void> {
  if (preparando) return
  preparando = true
  let paso: any
  try {
    await anotar($, 'preparando el goal')
    // Antes de armar el goal: la elección se fija con él, y con él armado la guardia
    // no deja preguntar. La cadena y la ventana de la IA no preguntan nada.
    if (!sigue && !(await permisoAlLanzar($))) return void (await $.ui.toast('hlry: sin ese permiso el goal no puede trabajar solo; no lancé nada'))
    const git = pedido ? pedido.git : sigue ? undefined : await gitAlLanzar($)
    if (!pedido && !sigue) {
      const m = await elegido($)
      // Elegir modelo es opcional: sin respuesta se lanza igual.
      if (m && !m.model) await preguntarModelos($).catch(() => {})
    }
    const r = await nodo($, 'cli/hlry.ts', ['empezar', await $.session.cwd()].concat(motor ? ['--motor', motor] : [], sigue ? ['--sigue'] : [], git ? ['--git', git] : []))
    if (!r.ok) return void (await $.ui.toast(`hlry: ${r.texto.slice(-300)}`))
    paso = JSON.parse(r.texto.split('\n').at(-1)!)
    if (!paso) {
      activo = null
      return void (await $.ui.toast('hlry: no queda ningún goal por hacer'))
    }
    activo = { goal: paso.goal, motor: paso.motor }
    visto = Date.now()
    await leerReglas($)
    await leerPantalla($)
    try {
      const uso = await $.session.usage()
      await apuntarUso($, uso.rateLimits, uso.cost?.usd)
    } catch {}
    if (pantalla.panel === 'si') await $.ui.open({ id: PANEL, title: 'hlry', columns: 44 })
    if (paso.aviso) await anotar($, `goal ${paso.goal} ${paso.aviso}`)
    await $.ui.toast(`hlry: empieza ${paso.goal} ${paso.titulo} (${paso.aviso ?? paso.motor})`)
  } catch (error) {
    await anotar($, 'falló al preparar el goal', mensaje(error))
    await $.ui.toast('hlry: no se pudo preparar el goal; mira /hlry registro')
    return
  } finally {
    preparando = false
  }
  await anotar($, `goal ${paso.goal} armado; lanzando ${paso.motor === 'goal' ? '/goal' : 'las tareas'}`)
  try {
    if (paso.motor === 'goal') await $.command.run({ command: 'goal', args: paso.condicion })
    else await $.prompt.submit({ text: paso.prompt })
    await anotar($, `goal ${paso.goal} lanzado`)
  } catch (error) {
    // Sin lanzar no puede quedar vigilado: se cerraría y subiría sin haber trabajado en él.
    activo = null
    await anotar($, 'no se pudo lanzar', mensaje(error))
    await notificar($, 'No se pudo lanzar el goal; si paraste el turno, sigue con /hlry empezar.')
    await nodo($, 'cli/hlry.ts', ['detener', await $.session.cwd()])
    await $.ui.toast('hlry: no se pudo lanzar el goal; mira /hlry registro')
  }
}

async function soltarGoal($: any, motor: string): Promise<void> {
  activo = null
  if (motor === 'goal') await $.command.run({ command: 'goal', args: 'clear' })
}

// El hook de parada avisa en .hlry/sesion.json; aquí se decide qué lanzar.
async function seguirCadena($: any): Promise<void> {
  if (!activo || ocupado) return
  let aviso: any
  try {
    aviso = JSON.parse(await $.fs.read(`${await $.session.cwd()}/.hlry/sesion.json`))
  } catch {
    return
  }
  if (!(aviso.n > visto)) return
  visto = aviso.n
  ocupado = true
  try {
    const { motor } = activo
    // Aprobando de uno en uno o con una sesión por goal, el siguiente lo pides tú.
    if (aviso.pide) {
      await $.ui.toast(`hlry: ${aviso.cerrado} ${aviso.resultado}. Ahora ${aviso.pide}.`)
      await notificar($, `${aviso.cerrado} ${aviso.resultado}. Ahora ${aviso.pide}.`)
      return await soltarGoal($, motor)
    }
    if (aviso.reanuda) {
      reanudaEn = aviso.reanuda
      const hora = new Date(aviso.reanuda).toLocaleTimeString()
      await $.ui.toast(`hlry: en pausa por tu límite de uso; sigo solo a las ${hora} si dejas la sesión abierta`)
      await notificar($, `En pausa por el límite de uso. Sigo a las ${hora}.`)
      return await soltarGoal($, motor)
    }
    if (!aviso.espera) {
      await $.ui.toast(`hlry: ${aviso.cerrado} ${aviso.resultado}; no hay más que lanzar (/hlry resumen)`)
      await notificar($, `${aviso.cerrado} ${aviso.resultado}; no hay más que lanzar.`)
      return await soltarGoal($, motor)
    }
    if (aviso.preguntar) {
      const si = 'Sí, sigue'
      const r = await $.ui.ask(`hlry: ${aviso.cerrado} ${aviso.resultado}. ¿Sigo con ${aviso.espera}?`, ['No, para aquí', si])
      if (r !== si) return await soltarGoal($, motor)
    }
    await arrancar($, undefined, true)
  } finally {
    ocupado = false
  }
}

async function guardarPlan($: any): Promise<string> {
  const motor = activo?.motor
  if (!(await preguntaSi($, 'El plan, su estado y su diario se guardan en .hlry/archivo/ y el proyecto queda sin plan. Si hay un goal en marcha, se detiene. ¿Lo archivo?', 'Sí, archivar'))) return 'No se archivó nada.'
  const r = await nodo($, 'panel/archivar.ts', [await $.session.cwd(), 'ya'])
  if (r.ok) {
    if (motor) void $.clock.after(300, () => void soltarGoal($, motor))
    await cargar($)
  }
  return r.texto
}

// Sin Node 24 los hooks no arrancan y la guardia no protege: hay que decirlo.
let falta = ''
async function revisarRequisitos($: any): Promise<void> {
  const version = async (orden: string): Promise<string> => {
    try {
      const r = await $.process.run([orden, '--version'], { cwd: $.plugin.root })
      return r.exitCode === 0 ? String(r.stdout).trim() : ''
    } catch {
      return ''
    }
  }
  const node = Number(/^v(\d+)/.exec(await version('node'))?.[1] ?? 0)
  falta = [node < 24 ? 'Node 24 o superior (sin él la guardia no protege)' : '', (await version('git')) ? '' : 'git'].filter(Boolean).join(' y ')
  if (falta) $.ui.toast(`hlry necesita ${falta}`)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'hlry', description: 'Planifica, lanza y sigue los goals: nuevo, aprobar, empezar, parar, corregir, tablero, config, biblioteca, resumen, ayuda' })
    // La IA puede llamarla; lo que hace depende del ajuste "control" y de tu respuesta.
    // Si no se puede registrar, el resto de hlry sigue igual.
    try {
      await $.tool.register({
        name: 'lanzar',
        // A la vista de la IA sin que la busque: si no, no la usa al decirle "dale".
        isDeferred: false,
        description: 'Usar cuando la persona pida, con las palabras que sea, que su plan de hlry se ejecute, arranque, continúe o se rehaga lo bloqueado ("dale", "hazlo ya", "córrelo", "termina el plan y ejecútalo"), con el plan ya escrito y validado. No preguntes antes: abre una ventana de sí o no y esa es la confirmación; con su sí, hlry aprueba y lanza. No la uses si solo opina o pregunta sobre el plan.',
        inputSchema: { type: 'object', properties: { accion: { type: 'string', enum: ['lanzar', 'rehacer'], description: 'rehacer: primero vuelve a dejar pendiente lo bloqueado' } } },
      })
    } catch {}
    await cargar($)
    await leerReglas($)
    await revisarRequisitos($)
    await leerPantalla($)
    $.clock.every(2000, () => void cargar($).then(() => seguirCadena($)).then(() => reanudar($)))
    return next(e)
  })

  on('command.run', { command: 'hlry' }, async ($, e) => {
    const [orden = '', ...resto] = e.args.trim().split(/\s+/).filter(Boolean)
    // Lo que se lanza desde dentro de un turno o de un comando va después, con la sesión libre.
    const luego = (fn: () => Promise<unknown>) => void $.clock.after(300, () => void fn())
    if (e.origin.kind === 'plugin' && orden) return { text: 'Estas órdenes las da la persona.' }
    if (orden === 'nuevo') {
      luego(() => $.command.run({ command: 'hlry:planificar', args: resto.join(' ') }))
      return { text: 'Vamos a planificar.' }
    }
    if (orden === 'aprobar') return { text: await aprobar($, resto.includes('--admitir-verdes')) }
    if (orden === 'empezar' || orden === 'seguir') {
      if (preparando) return { text: 'Ya se está preparando el goal. Si no arranca, mira /hlry registro.' }
      const { freno, pedido } = await frenoAlLanzar($)
      if (freno) return { text: freno }
      luego(() => arrancar($, resto[0] === 'goal' || resto[0] === 'casillas' ? resto[0] : undefined, false, pedido))
      return { text: 'Preparando el goal que toca… Si no arranca, mira /hlry registro.' }
    }
    if (orden === 'parar') {
      const motor = activo?.motor ?? 'goal'
      reanudaEn = 0
      await nodo($, 'cli/hlry.ts', ['detener', await $.session.cwd()])
      luego(() => soltarGoal($, motor))
      const resumen = await nodo($, 'cli/hlry.ts', ['resumen', await $.session.cwd()])
      return { text: resumen.ok ? `Cadena detenida.\n${resumen.texto}` : 'Cadena detenida.' }
    }
    if (orden === 'tablero') return { text: await tablero($) }
    if (orden === 'diagnostico') return { text: (await nodo($, 'cli/hlry.ts', ['diagnostico', await $.session.cwd()])).texto }
    if (orden === 'reintentar') return { text: (await nodo($, 'cli/hlry.ts', ['reintentar', await $.session.cwd()].concat(resto.slice(0, 1)))).texto }
    if (orden === 'corregir') return { text: (await nodo($, 'cli/hlry.ts', ['corregir', await $.session.cwd(), resto.join(' ')])).texto }
    if (orden === 'registro') return { text: (await nodo($, 'cli/hlry.ts', ['registro', await $.session.cwd()])).texto }
    if (orden === 'config') {
      const text = await config($, resto)
      if (text !== 'Sin cambios.') await leerPantalla($)
      return { text }
    }
    if (orden === 'biblioteca') return { text: await biblioteca($) }
    if (orden === 'cola') return { text: await enCola($, resto) }
    if (orden === 'archivar') return { text: await guardarPlan($) }
    if (orden === 'git') {
      if (!resto[0]) return { text: await preguntarGit($) }
      return { text: (await nodo($, 'cli/hlry.ts', ['git', await $.session.cwd(), resto[0]])).texto }
    }
    if (orden === 'resumen') return { text: (await nodo($, 'cli/hlry.ts', ['resumen', await $.session.cwd()])).texto }
    if (orden === 'modelos') {
      if (!resto[0]) return { text: await preguntarModelos($) }
      return { text: (await nodo($, 'cli/hlry.ts', ['modelos', await $.session.cwd(), resto[0]])).texto }
    }
    const ayuda = async (args: string[] = []) => (await nodo($, 'cli/hlry.ts', ['ayuda', ...args])).texto
    if (orden === 'ayuda') return { text: await ayuda(['--abrir']) }
    if (orden === 'estado') return { text: (await nodo($, 'cli/hlry.ts', ['estado', await $.session.cwd()])).texto }
    if (orden) return { text: await ayuda() }
    await cargar($)
    // Estrecho: va a un lado sin quitarle sitio a la conversación.
    await $.ui.open({ id: PANEL, title: 'hlry', columns: 44 })
    const aviso = falta ? `Falta ${falta}.\n` : ''
    // Fuera de la pantalla completa Claude Code no tiene sitio al lado para ningún panel.
    const lado = e.presentation?.isFullscreen === false ? 'Para verlo a un lado: /tui fullscreen (desde 110 columnas).\n' : ''
    return { text: `${aviso}Panel de hlry abierto.\n${lado}Órdenes y tutorial: /hlry ayuda` }
  })

  on('tool.call', { tool: 'mcp__hlry__lanzar' as 'Bash' }, async ($, e: any) => {
    // Un subagente no pide nada, y con un goal en marcha no hay qué lanzar.
    if (e.agentId) return { deny: 'hlry: esto solo lo pide la conversación principal.' }
    if (activo || preparando) return { result: 'Ya hay un goal en marcha.' }
    if (contestada) return { result: 'La persona ya contestó esa ventana. No la abras otra vez hasta que ella lo pida de nuevo.' }
    contestada = true
    const pedido = await pedidoPorLaIA($, e.accion === 'rehacer' ? 'rehacer' : 'lanzar')
    contestada = pedido.pregunto
    if (pedido.lanzar) void $.clock.after(300, () => void arrancar($, undefined, false, { git: pedido.git }))
    return { result: pedido.texto }
  }).catch(() => ({ deny: 'hlry: no pude mostrarte la confirmación, así que no se lanza nada.' }))

  // Un mensaje de la persona permite una ventana nueva y relee el ajuste "control".
  on('prompt.submit', async ($, e: any, next) => {
    if (e.origin?.kind !== 'plugin' && !e.isMeta) {
      contestada = false
      await leerReglas($)
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  // Por la terminal la IA no aprueba ni lanza: esas órdenes son tuyas.
  for (const tool of ['Bash', 'PowerShell'] as const)
    on('tool.call', { tool: tool as 'Bash' }, ($, e: any, next) => (prohibida(e.command) ? (void anotar($, 'la guardia negó', `${tool}: aprobar o lanzar · ${String(e.command)}`), { deny: 'hlry: aprobar y lanzar goals es decisión de una persona (/hlry aprobar, /hlry empezar). Si solo escribes un texto que lo menciona, usa la herramienta de edición.' }) : next(e)))
      // Si la comprobación falla no se sabe qué es: no pasa.
      .catch(($, e: any, next: any) => (next.called ? next(e) : { deny: 'hlry: no pude comprobar esta orden, así que no se ejecuta.' }))

  // Los subagentes usan el modelo que eligió la persona en hlry, salvo que se pida otro. Si no
  // eligió, el de hlry va solo a los genéricos y a los suyos: otro agente puede traer su modelo.
  on('tool.call', { tool: 'Agent' }, async ($, e: any, next) => {
    if (e.model || e.subagent_type === 'fork') return next(e)
    const m = await elegido($)
    const propio = !e.subagent_type || ['general-purpose', 'claude'].includes(e.subagent_type) || e.subagent_type.startsWith('hlry:')
    const aplica = m?.fuente === 'hlry' || (m?.fuente === 'defecto' && propio)
    return next(aplica ? { ...e, model: m!.model, effort: e.effort ?? m!.effort } : e)
  }).catch(($, e, next) => next(e))

  // El consumo del plan, para que el tope de uso funcione sin línea de estado.
  on('session.measure', async ($, e, next) => {
    const hecho = await next(e)
    await apuntarUso($, e.rateLimits, (e as any).cost?.usd)
    return hecho
  })

  // Un plugin no puede instalar reglas: van en las instrucciones de la sesión.
  on('prompt.compose', async ($, e, next) => {
    const r = await next(e)
    return reglas ? { sections: [...r.sections, { id: 'hlry:reglas', text: reglas, scope: 'session' as const }] } : r
  })

  dibujar(on, () => pantalla.franja)
}
