// Plan para máquina: la única fuente de qué hay que hacer y cómo se comprueba.
import type { Estado } from './estado.ts'
import { existsSync, readFileSync } from 'node:fs'
import { plano } from './plano.ts'
import { dirname } from 'node:path'
import { ajuste } from './ajustes.ts'

export type Comprobacion = { cmd: string[]; timeoutSeg?: number }
export type Tarea = {
  id: string
  titulo: string
  instruccion: string
  depende?: string[]
  comprobacion: Comprobacion[]
  /** Archivos de los que depende la comprobación: la IA no puede cambiarlos. */
  protege?: string[]
  /** Si se indica, la IA solo puede escribir aquí (archivos o carpetas). */
  archivos?: string[]
  /** Área del mapa a la que pertenece. */
  area?: string
  /** Lleva mucho rato: unas pocas así ya justifican un goal. */
  larga?: boolean
}
export type Goal = {
  id: string
  titulo: string
  depende?: string[]
  tareas: Tarea[]
  /** Evaluación del goal completo, aparte de la de cada tarea. */
  comprobacion?: Comprobacion[]
  /** "plan": corto y simple, lo entrega hlry. "goal": largo y técnico, con /goal. */
  tipo?: Tipo
  /** Lo que hay que saber para trabajar y no está en las tareas. */
  contexto?: string
  restricciones?: string[]
  fueraDeAlcance?: string[]
  /** Cuándo parar y qué reportar en vez de insistir. */
  bloqueo?: string
  /** Una sesión de solo lectura revisa el goal al terminar; la lista son los criterios que juzga. */
  revision?: boolean | string[]
  /** Cómo lo prueba la persona cuando el goal se cierra. */
  probar?: string
  /** Qué pasa al cerrarlo; manda sobre "flujo.encadenar". */
  alTerminar?: Encadenar
  /** Lo añadió la IA con "hlry proponer". */
  propuesto?: boolean
}
export type Tipo = 'plan' | 'goal'
export type Encadenar = 'seguido' | 'preguntar' | 'parar'
/** Lo que la persona y la IA acuerdan al planificar. */
export type Flujo = { motor?: 'goal' | 'casillas'; encadenar?: Encadenar; preguntas?: 'anotar' | 'permitir' }
const MOTORES = ['goal', 'casillas']
const ENCADENAR = ['seguido', 'preguntar', 'parar']
export type Limites = {
  intentos: number
  minutosPorTurno: number
  horasTotales: number
  esperaLimiteMin: number
  esperasLimiteMax: number
  /** Porcentaje del límite de uso de Claude en el que se para. */
  usoMaximo: number
}
export type Plan = {
  objetivo: string
  limites: Limites
  goals: Goal[]
  /** Órdenes que la IA puede ejecutar sin preguntar, p. ej. "Bash(node --test *)". */
  permitidos?: string[]
  /** Con git: trabajar en una rama "hlry/..." y hacer un commit por tarea. */
  /** Con aislar, "correr" trabaja en una copia aparte y no toca la carpeta. */
  git?: { rama: string; aislar?: boolean }
  /** Motor y encadenado de los goals en la sesión abierta. */
  flujo?: Flujo
  /** Permiso para que la IA añada goals al terminar, con tope. */
  continuacion?: { maxGoals: number }
  /** Lo que la IA dio por hecho sin que la persona lo dijera. */
  supuestos?: string[]
}

export const LIMITES: Limites = {
  intentos: 3,
  minutosPorTurno: 30,
  horasTotales: 8,
  esperaLimiteMin: 15,
  esperasLimiteMax: 40,
  usoMaximo: 90,
}

const esTexto = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

/** Devuelve la lista de errores; vacía si el plan es válido. */
// Los ids forman parte de rutas y vistas: sin separadores ni "..".
const idValido = (id: string) => /^[A-Za-z0-9][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)*$/.test(id)

// Lista cerrada: probar, compilar, revisar y mirar. Lo demás lo abre la persona con "permitidos todos".
const SEGURAS = [
  /^node --test( |$)/,
  /^(npm|pnpm|yarn) (test|lint|build|run [\w:.-]+)( |$)/,
  /^(pytest|ruff|mypy|tsc|eslint|prettier|vitest|jest)( |$)/,
  /^cargo (test|build|check|clippy|fmt)( |$)/,
  /^(go (test|build|vet)|dotnet (test|build))( |$)/,
  /^(git (status|diff|log|show)|ls|cat|wc)( |$)/,
]
const fueraDeLaLista = (permiso: string): boolean => {
  const orden = permiso.slice(permiso.indexOf('(') + 1, -1).trim().replace(/:\*$/, ' *')
  // Opciones que cargan código de un archivo o escriben donde se les diga.
  const opciones = /\s(--(output|ext-diff|textconv|import|require|loader|experimental-loader|config|plugin|pre)\b|-o\b)/.test(orden) || /^(pytest|eslint|vitest|jest)\b.*\s-(c|p|r)\b/.test(orden)
  return opciones || /[;&|<>$`\r\n]/.test(orden) || !SEGURAS.some(s => s.test(orden))
}

export function validarPlan(dato: any, raiz?: string): string[] {
  const errores: string[] = []
  if (!dato || typeof dato !== 'object') return ['el plan no es un objeto']
  if (!esTexto(dato.objetivo)) errores.push('falta "objetivo"')
  const flujo = dato.flujo ?? {}
  if (flujo.motor !== undefined && !MOTORES.includes(flujo.motor)) errores.push(`"flujo.motor" es ${MOTORES.join(' o ')}`)
  if (flujo.encadenar !== undefined && !ENCADENAR.includes(flujo.encadenar)) errores.push(`"flujo.encadenar" es ${ENCADENAR.join(', ')}`)
  if (flujo.preguntas !== undefined && !['anotar', 'permitir'].includes(flujo.preguntas)) errores.push('"flujo.preguntas" es anotar o permitir')
  if (dato.supuestos !== undefined && !(Array.isArray(dato.supuestos) && dato.supuestos.every(esTexto))) errores.push('"supuestos" debe ser una lista de textos')
  for (const g of Array.isArray(dato.goals) ? dato.goals : [])
    if (g?.alTerminar !== undefined && !ENCADENAR.includes(g.alTerminar)) errores.push(`goal ${g.id}: "alTerminar" es ${ENCADENAR.join(', ')}`)
  if (!Array.isArray(dato.goals) || dato.goals.length === 0) return [...errores, 'falta "goals"']
  for (const [clave, valor] of Object.entries(dato.limites ?? {})) {
    if (!(clave in LIMITES)) errores.push(`límite desconocido: ${clave}`)
    else if (typeof valor !== 'number' || !(valor > 0)) errores.push(`límite no positivo: ${clave}`)
  }

  const abierta = raiz !== undefined && ajuste(raiz, 'permitidos') === 'todos'
  if (dato.permitidos !== undefined) {
    if (!Array.isArray(dato.permitidos) || !dato.permitidos.every(esTexto)) errores.push('"permitidos" debe ser una lista de textos')
    else
      for (const p of dato.permitidos)
        if (!/^(Bash|PowerShell)\(.+\)$/.test(p) || /^\w+\(\s*\*/.test(p) || p.includes(',') || /\bgit\s+push\b/.test(p) || (!abierta && fueraDeLaLista(p)))
          errores.push(`orden no admitida en "permitidos": ${plano(p)}`)
  }
  // 0 es "no": es lo que se escribe cuando la persona contesta que no.
  if (dato.continuacion !== undefined && !(Number.isInteger(dato.continuacion?.maxGoals) && dato.continuacion.maxGoals >= 0))
    errores.push('"continuacion.maxGoals" debe ser un entero de 0 en adelante')
  if (dato.git !== undefined && !/^hlry\/[\w.-]+$/.test(dato.git?.rama ?? ''))
    errores.push('"git.rama" debe empezar por "hlry/"')

  const comprobaciones = (lista: unknown, donde: string) => {
    // Con 0 no habría límite y el gancho de parada moriría esperando.
    for (const c of Array.isArray(lista) ? lista : [])
      if (c?.timeoutSeg !== undefined && !(typeof c.timeoutSeg === 'number' && c.timeoutSeg > 0 && c.timeoutSeg <= 3600)) errores.push(`${donde}: "timeoutSeg" debe ir de 1 a 3600`)
    if (!Array.isArray(lista) || lista.length === 0) return errores.push(`${donde}: sin comprobación`)
    for (const c of lista) {
      if (!Array.isArray(c?.cmd) || c.cmd.length === 0 || !c.cmd.every(esTexto))
        errores.push(`${donde}: "cmd" debe ser una lista de textos`)
    }
  }
  const nodos = (lista: any[], tipo: string, ajenos = new Set<string>()) => {
    const ids = new Set<string>()
    for (const n of lista) {
      if (!esTexto(n?.id)) errores.push(`${tipo} sin "id"`)
      else if (!idValido(n.id)) errores.push(`${tipo}: id no válido: ${n.id}`)
      else if (ids.has(n.id)) errores.push(`${tipo} repetido: ${n.id}`)
      else ids.add(n.id)
      if (!esTexto(n?.titulo)) errores.push(`${tipo} ${n?.id}: sin "titulo"`)
    }
    for (const n of lista)
      for (const d of n?.depende ?? [])
        if (!ids.has(d) && !ajenos.has(d)) errores.push(`${tipo} ${n.id}: depende de ${d}, que no existe`)
    // ciclos
    // se unen las dependencias de ids repetidos para no ocultar un ciclo
    const porId = new Map<string, any>()
    for (const n of lista) porId.set(n?.id, { depende: [...(porId.get(n?.id)?.depende ?? []), ...(n?.depende ?? [])] })
    const visto = new Map<string, number>()
    const ciclo = (id: string): boolean => {
      if (visto.get(id) === 2) return false
      if (visto.get(id) === 1) return true
      visto.set(id, 1)
      const hay = (porId.get(id)?.depende ?? []).some((d: string) => porId.has(d) && ciclo(d))
      visto.set(id, 2)
      return hay
    }
    if ([...ids].some(ciclo)) errores.push(`hay un ciclo de dependencias entre ${tipo}s`)
  }

  nodos(dato.goals, 'goal')
  const textos = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every(esTexto)
  for (const g of dato.goals) {
    if (g?.tipo !== undefined && !['plan', 'goal'].includes(g.tipo)) errores.push(`goal ${g.id}: "tipo" es plan o goal`)
    for (const campo of ['restricciones', 'fueraDeAlcance'])
      if (g?.[campo] !== undefined && !textos(g[campo])) errores.push(`goal ${g.id}: "${campo}" debe ser una lista de textos`)
    for (const campo of ['contexto', 'bloqueo', 'probar'])
      if (g?.[campo] !== undefined && !esTexto(g[campo])) errores.push(`goal ${g.id}: "${campo}" debe ser un texto`)
    // Un goal largo corre sin nadie mirando: sin esto no sabe cuándo parar ni qué no tocar.
    if (g?.tipo === 'goal' && !(g.fueraDeAlcance && g.bloqueo)) errores.push(`goal ${g.id}: un goal necesita "fueraDeAlcance" y "bloqueo"`)
    if (g?.revision !== undefined && typeof g.revision !== 'boolean' && !textos(g.revision))
      errores.push(`goal ${g.id}: "revision" es true o una lista de criterios`)
  }
  const todas = dato.goals.flatMap((g: any) => (Array.isArray(g?.tareas) ? g.tareas : []))
  if (new Set(todas.map((t: any) => t?.id)).size !== todas.length)
    errores.push('los "id" de tarea deben ser únicos en todo el plan')
  for (const g of dato.goals) {
    if (!Array.isArray(g?.tareas) || g.tareas.length === 0) {
      errores.push(`goal ${g?.id}: sin tareas`)
      continue
    }
    // Una tarea puede nombrar las de un goal del que depende: así se sabe qué necesita de él.
    const previas = dato.goals.filter((o: any) => g.depende?.includes(o?.id)).flatMap((o: any) => (Array.isArray(o.tareas) ? o.tareas.map((t: any) => t?.id) : []))
    nodos(g.tareas, 'tarea', new Set<string>(previas))
    for (const t of g.tareas) {
      if (!esTexto(t?.instruccion)) errores.push(`tarea ${t?.id}: sin "instruccion"`)
      comprobaciones(t?.comprobacion, `tarea ${t?.id}`)
    }
    if (g.comprobacion !== undefined) comprobaciones(g.comprobacion, `goal ${g.id}`)
  }
  return errores
}

/** Un goal puede correr si el anterior salió, o si lo que necesita de él está hecho. */
export function cumplida(plan: Plan, estado: Estado, goal: Goal, anterior: string): boolean {
  const situacion = estado.goals[anterior]!.situacion
  if (situacion !== 'bloqueado') return situacion === 'cerrado'
  const suyas = plan.goals.find(g => g.id === anterior)!.tareas.map(t => t.id)
  const faltan = suyas.filter(id => estado.tareas[id]!.situacion !== 'hecha')
  // Si solo lo paró la revisión no falta nada; si no, hay que saber qué pide este de aquel.
  const pide = goal.tareas.flatMap(t => t.depende ?? []).filter(id => suyas.includes(id))
  const soloRevision = !faltan.length && !estado.goals[anterior]!.motivo
  return soloRevision || (pide.length > 0 && !pide.some(id => faltan.includes(id)))
}

export function cargarPlan(ruta: string, raiz = dirname(dirname(ruta))): Plan {
  if (!existsSync(ruta)) throw new Error('no hay plan (.hlry/plan.json); empieza con /hlry nuevo')
  const dato = JSON.parse(readFileSync(ruta, 'utf8'))
  const errores = validarPlan(dato, existsSync(raiz) ? raiz : undefined)
  if (errores.length) throw new Error(`plan no válido:\n- ${errores.join('\n- ')}`)
  return { ...dato, limites: { ...LIMITES, ...dato.limites } }
}
