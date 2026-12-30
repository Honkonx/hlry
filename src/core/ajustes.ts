// Lo que la persona elige y vale para cualquier plan: el modelo de los subagentes.
// También detecta kit-agents (un kit propio en .claude) para no pisarlo.
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { MODOS_GIT, type ModoGit } from './cierre-git.ts'
import { rutaPersonal, rutas } from './estado.ts'
import type { Plan } from './plan.ts'
import { escribirEntero } from './seguro.ts'

export const MODELOS = {
  haiku: { model: 'haiku', effort: 'high', para: 'planes Pro: gasta menos' },
  sonnet: { model: 'sonnet', effort: 'medium', para: 'planes Max o superiores: rinde más' },
} as const
export type Eleccion = keyof typeof MODELOS
/** La persona no quiere que hlry ajuste nada: decide su herramienta. */
const NO_TOCAR = 'no-tocar'

export type Modelos = {
  /** null: hlry no lo cambia. */
  model: string | null
  effort: string | null
  /** 'defecto': lo pone hlry porque nadie lo definió. */
  fuente: 'hlry' | 'kit-agents' | 'claude' | 'defecto' | 'no-tocar' | null
}

const casa = () => process.env.HLRY_HOME ?? join(homedir(), '.hlry')
const casaClaude = () => process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude')
const leerJson = (ruta: string): any => {
  try {
    return JSON.parse(readFileSync(ruta, 'utf8'))
  } catch {
    return null
  }
}

export function fijarModelos(raiz: string, eleccion: string, paraTodo = false): void {
  const validas = [...Object.keys(MODELOS), NO_TOCAR]
  if (!validas.includes(eleccion)) throw new Error(`elige ${validas.join(' o ')}`)
  guardar(raiz, 'modelos', eleccion, paraTodo)
}

export function fijarGit(raiz: string, modo: string, paraTodo = false): void {
  if (!Object.hasOwn(MODOS_GIT, modo)) throw new Error(`elige ${Object.keys(MODOS_GIT).join(', ')}`)
  guardar(raiz, 'git', modo, paraTodo)
}

/** null: la persona no lo ha elegido y hlry no toca git. */
export function modoGit(raiz: string): ModoGit | null {
  for (const ruta of [rutaPersonal(raiz, 'ajustes'), join(casa(), 'ajustes.json')]) {
    const modo = leerJson(ruta)?.git
    if (Object.hasOwn(MODOS_GIT, modo ?? '')) return modo
  }
  // El proyecto puede quitar permisos, nunca darlos.
  return leerJson(join(raiz, '.hlry/ajustes.json'))?.git === 'no' ? 'no' : null
}

// El archivo del proyecto lo escribían versiones anteriores: se lee el último, nunca por encima de la persona.
const dondeElegido = (raiz: string) => [rutaPersonal(raiz, 'ajustes'), join(casa(), 'ajustes.json'), join(raiz, '.hlry/ajustes.json')]

function guardar(raiz: string, clave: string, valor: string | undefined, paraTodo: boolean): void {
  const ruta = paraTodo ? join(casa(), 'ajustes.json') : rutaPersonal(raiz, 'ajustes')
  mkdirSync(join(ruta, '..'), { recursive: true, mode: 0o700 })
  escribirEntero(ruta, JSON.stringify({ ...leerJson(ruta), [clave]: valor }, null, 2) + '\n')
}

const SENALES = ['rules/usuario-declara-listo.md', 'rules/planes-con-casillas.md', 'rules/subagentes-max-3-y-verificar.md', 'perfiles/modelos.json']

/** Carpeta .claude que trae kit-agents (la del proyecto o la personal), o null. */
export function buscarKitAgents(raiz: string): { carpeta: string; senales: string[] } | null {
  for (const carpeta of [join(raiz, '.claude'), casaClaude()]) {
    if (existsSync(join(carpeta, 'kit-agents.md'))) return { carpeta, senales: ['kit-agents.md'] }
    const senales = SENALES.filter(s => existsSync(join(carpeta, s)))
    if (senales.length >= 2) return { carpeta, senales }
  }
  return null
}

export function modelos(raiz: string): Modelos {
  // 1. Lo elegido en hlry: en este proyecto y, si no, para todos.
  for (const ruta of dondeElegido(raiz)) {
    const eleccion = leerJson(ruta)?.modelos
    if (eleccion === NO_TOCAR) return { model: null, effort: null, fuente: NO_TOCAR }
    if (Object.hasOwn(MODELOS, eleccion ?? '')) {
      const { model, effort } = MODELOS[eleccion as Eleccion]
      return { model, effort, fuente: 'hlry' }
    }
  }
  // 2. El perfil de kit-agents.
  const kit = buscarKitAgents(raiz)
  if (kit) {
    const dato = leerJson(join(kit.carpeta, 'perfiles/modelos.json'))
    const ejecutor = dato?.perfiles?.[dato?.perfil_por_defecto]?.['claude-code']?.ejecutor
    if (ejecutor?.modelo) return { model: ejecutor.modelo, effort: ejecutor.esfuerzo ?? null, fuente: 'kit-agents' }
  }
  // 3. Lo que ya fije Claude Code en sus ajustes.
  for (const ruta of [join(raiz, '.claude/settings.local.json'), join(raiz, '.claude/settings.json'), join(casaClaude(), 'settings.json')]) {
    const model = leerJson(ruta)?.env?.CLAUDE_CODE_SUBAGENT_MODEL
    if (model) return { model, effort: null, fuente: 'claude' }
  }
  // 4. Nadie lo definió. Con kit-agents mandan sus reglas, así que hlry no pone ninguno.
  if (kit) return { model: null, effort: null, fuente: null }
  const { model, effort } = MODELOS.haiku
  return { model, effort, fuente: 'defecto' }
}

/** Deja por escrito cómo se adapta hlry a este proyecto. */
export function anotarKit(raiz: string): string {
  const kit = buscarKitAgents(raiz)
  const texto = kit
    ? [
        '# kit-agents: detectado',
        '',
        // Sin rutas de usuario: este archivo puede acabar en git.
        `Señales en \`${kit.carpeta === join(raiz, '.claude') ? '.claude' : '~/.claude'}\`: ${kit.senales.join(', ')}.`,
        '',
        '- Mandan sus reglas; hlry no añade las suyas.',
        '- Sus planes con casillas (`docs/planes/`, `docs/goal/`) se traen con `hlry importar`.',
        '- El modelo de los subagentes sale de su perfil, salvo que elijas otro con `hlry modelos`.',
      ]
    : ['# kit-agents: no está', '', 'hlry usa sus propias reglas, skills y agentes.']
  mkdirSync(join(raiz, '.hlry'), { recursive: true })
  const final = texto.join('\n') + '\n'
  escribirEntero(join(raiz, '.hlry/kit-agents.md'), final)
  return final
}

/** Lo que se ve y se cambia con "hlry config". Lo elegido aquí manda sobre el plan. */
type Ajuste = { grupo: string; frase: string; valores: readonly string[]; rango?: readonly [number, number] }
const lista = (grupo: string, frase: string, ...valores: string[]): Ajuste => ({ grupo, frase, valores })
const numero = (grupo: string, frase: string, min: number, max: number): Ajuste => ({ grupo, frase, valores: [], rango: [min, max] })
export const AJUSTES = {
  libertad: lista('Libertad', 'qué puede hacer la IA sin ti (pone varios ajustes a la vez); con un goal en marcha ningún modo espera', 'cuidado', 'normal', 'libre'),
  git: lista('Lo de cada día', 'qué hace hlry con git al cerrar un goal', 'no', 'commit', 'subir', 'preguntar'),
  modelos: lista('Lo de cada día', 'modelo de los subagentes (sin elegir: haiku en high)', 'haiku', 'sonnet', NO_TOCAR),
  horas: numero('Lo de cada día', 'horas máximas trabajando solo', 1, 720),
  uso: numero('Lo de cada día', 'porcentaje de tu límite de uso en el que se para', 1, 100),
  reanudar: lista('Lo de cada día', 'al liberarse tu límite de uso, seguir solo (con la sesión abierta)', 'no', 'si'),
  avisos: lista('Lo de cada día', 'aviso del sistema cuando la cadena para', 'si', 'no'),
  permiso: lista('Protección', 'al lanzar un goal: dar el permiso de trabajar sin preguntar, o preguntarte antes', 'dar', 'preguntar'),
  guardia: lista('Protección', 'lo dudoso con un goal en marcha: negarlo o preguntarte (libre: deja pasar parte)', 'estricta', 'normal', 'libre'),
  control: lista('Protección', 'la IA puede pedir aprobar y lanzar; tú contestas sí o no', 'no', 'si'),
  permitidos: lista('Protección', 'qué puede pedir un plan para la IA: pruebas y compilación, o cualquier orden', 'seguros', 'todos'),
  'eleccion-git': lista('Protección', 'quién guarda qué hace hlry con git cuando se pregunta', 'persona', 'ia'),
  aprobar: lista('Aprobación y git', 'cuánto apruebas de cada vez', 'todo', 'uno'),
  rama: lista('Aprobación y git', 'en qué rama se trabaja', 'actual', 'nueva'),
  previos: lista('Aprobación y git', 'commits tuyos sin subir al empezar: "subir" los incluye', 'no', 'subir'),
  'ganchos-git': lista('Aprobación y git', 'los commits y el push de hlry ejecutan los hooks del repositorio', 'no', 'si'),
  'al-abrir': lista('Aprobación y git', 'al abrir un proyecto con un plan nuevo: pedir "si" o aprobarlo al dar el permiso', 'confirmar', 'directo'),
  documentar: lista('Al terminar cada goal', 'actualizar documentación y registro de cambios', 'si', 'no'),
  memoria: lista('Al terminar cada goal', 'guardar en .memory/ lo que otra sesión necesitará', 'si', 'no'),
  revisor: lista('Al terminar cada goal', 'normal: con cambios pendientes no cierra, sin revisor sí · exigir: tampoco sin revisor · opcional: cierra siempre', 'normal', 'exigir', 'opcional'),
  motor: lista('Goals', 'quién reparte las tareas', 'goal', 'casillas'),
  encadenar: lista('Goals', 'qué pasa al terminar un goal', 'seguido', 'preguntar', 'parar'),
  sesiones: lista('Goals', 'dónde se lanza el goal siguiente', 'misma', 'nueva'),
  nuevos: numero('Goals', 'goals que la IA puede añadir (0: ninguno)', 0, 100),
  'correr-nuevos': lista('Goals', 'los goals que añade la IA', 'esperar', 'ejecutar'),
  preguntas: lista('Goals', 'qué hace la IA con una duda', 'anotar', 'permitir'),
  hechos: lista('Goals', 'un goal cuyas comprobaciones ya pasan', 'saltar', 'trabajar'),
  investigar: lista('Al planificar', 'buscar información fuera antes de planificar', 'preguntar', 'si', 'no'),
  sobrantes: lista('Al planificar', 'ideas que no entraron en los goals', 'preguntar', 'anotar'),
  'tareas-min': numero('Tamaño de cada goal', 'mínimo de tareas por goal', 1, 100),
  'largas-min': numero('Tamaño de cada goal', 'con estas tareas largas basta, aunque sean menos', 1, 100),
  'goal-corto': lista('Tamaño de cada goal', 'un goal que no llega: juntarlo, pasarlo a plan o dejarlo', 'juntar', 'plan', 'dejar'),
  'tareas-max': numero('Tamaño de cada goal', 'máximo de tareas por goal', 1, 100),
  tamano: lista('Tamaño de cada goal', 'un goal fuera de tamaño', 'avisar', 'exigir'),
  turnos: numero('Límites', 'turnos máximos de cada /goal (0: sin tope)', 0, 10000),
  intentos: numero('Límites', 'intentos sin avance antes de bloquear una tarea', 1, 20),
  minutos: numero('Límites', 'minutos máximos por turno (solo con "hlry correr")', 1, 240),
  sinuso: lista('Límites', 'si el dato de uso deja de llegar a mitad de corrida', 'parar', 'seguir'),
  seguidos: numero('Límites', 'goals cerrados por corrida antes de parar (0: sin tope)', 0, 1000),
  ayudantes: lista('IA', 'subagentes a la vez (0: trabaja sola)', '0', '1', '2', '3', NO_TOCAR),
  franja: lista('Pantalla', 'línea de avance en el modo clásico', 'si', 'no'),
  panel: lista('Pantalla', 'abrir el panel al empezar un goal', 'no', 'si'),
  registro: lista('Pantalla', 'anotar pasos y errores en .hlry/registro.log', 'si', 'no'),
} satisfies Record<string, Ajuste>
export type Clave = keyof typeof AJUSTES
const CLAVES = Object.keys(AJUSTES) as Clave[]

const valido = (clave: Clave, valor: string) => {
  const { valores, rango } = AJUSTES[clave] as Ajuste
  return rango ? /^\d+$/.test(valor) && Number(valor) >= rango[0] && Number(valor) <= rango[1] : valores.includes(valor)
}

// Lo que da más autonomía se avisa antes de activarlo.
const CONSECUENCIAS: Record<string, string> = {
  'correr-nuevos ejecutar': 'los goals que añada la IA correrán sin que los leas.',
  'guardia normal': 'sin un goal en marcha, lo dudoso te lo preguntará en vez de negarlo; con un goal se sigue negando.',
  'guardia libre': 'las órdenes que quizá toquen un archivo protegido, o los ajustes de la propia guardia, pasarán sin preguntarte; si cambia un protegido, hlry para.',
  'ganchos-git si': 'los hooks que traiga la carpeta se ejecutarán en tu equipo.',
  'al-abrir directo': 'dar el permiso aprobará el plan que haya, sin preguntar aparte.',
  'permitidos todos': 'un plan podrá dejar a la IA ejecutar cualquier orden sin preguntarte.',
  'eleccion-git ia': 'la IA podrá cambiar qué hace hlry con git.',
  'libertad libre': 'la IA podrá elegir qué se hace con git y tocar sin preguntarte lo que quizá esté protegido (incluida la guardia); un plan podrá permitir cualquier orden y hlry hará push sin preguntarte (solo a un repositorio privado).',
  'control si': 'la IA podrá abrirte la ventana para aprobar y lanzar; sin tu sí no pasa nada.',
  'permiso dar': 'al lanzar, la IA podrá ejecutar órdenes, editar y consultar la web sin preguntarte, en esa carpeta.',
  'git subir': 'hlry hará commit y push sin preguntarte (solo a un repositorio privado).',
  'encadenar seguido': 'los goals correrán uno tras otro sin que mires cada uno.',
  'preguntas anotar': 'la IA decidirá sola sus dudas y las dejará apuntadas.',
  'aprobar todo': 'una sola aprobación vale para todos los goals del plan.',
  'sesiones misma': 'el goal siguiente empieza en esta sesión sin que escribas nada.',
  'previos subir': 'el push llevará también tus commits sin subir.',
  'reanudar si': 'volverá a gastar tu cuota sin que lo pidas.',
  'sinuso seguir': 'sin dato de uso puede agotar tu límite.',
  'revisor opcional': 'un goal cuyas pruebas pasan puede cerrarse sin revisión o con lo que el revisor pidió sin corregir.',
}
export const consecuencia = (clave: string, valor: string): string => {
  if (clave === 'uso' && Number(valor) > 90) return 'puede agotar tu límite antes de parar.'
  if (clave === 'horas' && Number(valor) > 24) return 'podrá trabajar solo más de un día seguido.'
  if (clave === 'seguidos' && valor === '0') return ''
  if (clave === 'nuevos') return Number(valor) > 0 ? 'la IA podrá añadir goals, con comprobaciones como las que ya aprobaste.' : ''
  return CONSECUENCIAS[`${clave} ${valor}`] ?? ''
}

// Fuera del proyecto: un repositorio ajeno no puede traer ajustes que le den más libertad.
const propios = (raiz: string) => rutaPersonal(raiz, 'ajustes')

/** Lo elegido para este proyecto y, si no, para todos; undefined: manda el plan. */
export function ajuste(raiz: string, clave: Clave): string | undefined {
  for (const ruta of [propios(raiz), join(casa(), 'ajustes.json')]) {
    const valor = leerJson(ruta)?.[clave]
    if (typeof valor === 'string' && valido(clave, valor)) return valor
  }
}

/** Los límites que la persona fijó mandan sobre los del plan. */
export function conLimites(raiz: string, plan: Plan): Plan {
  const limites = { ...plan.limites }
  for (const [clave, campo] of [['horas', 'horasTotales'], ['intentos', 'intentos'], ['minutos', 'minutosPorTurno']] as const) {
    const valor = ajuste(raiz, clave)
    if (valor) limites[campo] = Number(valor)
  }
  return { ...plan, limites }
}

type Nivel = 'cuidado' | 'normal' | 'libre'
const FABRICA = ['guardia', 'control', 'aprobar', 'encadenar', 'git', 'permitidos', 'eleccion-git', 'al-abrir', 'ganchos-git', 'permiso', 'reanudar'] as const
/** Cada modo es un grupo de ajustes; "auto" devuelve el de fábrica. */
export const NIVELES: Record<Nivel, { resumen: string; pone: Partial<Record<Clave, string>> }> = {
  cuidado: {
    resumen: 'pregunta antes de dar permisos · apruebas goal a goal · lo dudoso se niega · git: solo commit',
    pone: { guardia: 'estricta', control: 'no', aprobar: 'uno', encadenar: 'preguntar', git: 'commit', permitidos: 'seguros', 'eleccion-git': 'persona', 'al-abrir': 'confirmar', 'ganchos-git': 'no', permiso: 'preguntar', reanudar: 'no' },
  },
  normal: {
    resumen: 'de fábrica: permisos dados al lanzar · apruebas el plan entero · "dale" lanza · lo dudoso se niega · git: lo eliges tú',
    pone: Object.fromEntries(FABRICA.map(c => [c, 'auto'])),
  },
  libre: {
    resumen: 'lo que quizá toque un protegido pasa y se anota · cualquier orden permitida · commit y push (repos privados)',
    pone: { guardia: 'libre', control: 'si', aprobar: 'todo', encadenar: 'seguido', git: 'subir', permitidos: 'todos', 'eleccion-git': 'ia', 'al-abrir': 'confirmar', 'ganchos-git': 'no', permiso: 'dar', reanudar: 'si' },
  },
}

/** El modo que coincide con lo elegido; si no coincide ninguno, "a tu medida". */
function nivel(raiz: string): Nivel | 'a tu medida' {
  const es = (n: Nivel) => Object.entries(NIVELES[n].pone).every(([c, v]) => ajuste(raiz, c as Clave) === v)
  if (es('cuidado')) return 'cuidado'
  if (es('libre')) return 'libre'
  // Lo de fábrica: nada cambiado. Git no cuenta, porque siempre se elige aparte.
  const fabrica = FABRICA.every(c => c === 'git' || rige(raiz, c) === DEFECTOS[c])
  return fabrica ? 'normal' : 'a tu medida'
}

/** Lo elegido o, si no, lo de fábrica. */
export const rige = (raiz: string, clave: Clave): string | undefined => ajuste(raiz, clave) ?? DEFECTOS[clave]

/** "auto" quita lo elegido y vuelve a mandar el plan. */
export function fijarAjuste(raiz: string, clave: string, valor: string, paraTodo = false): void {
  if (clave === 'libertad') {
    const elegido = valor === 'auto' ? 'normal' : valor
    if (!Object.hasOwn(NIVELES, elegido)) throw new Error(`modos: ${Object.keys(NIVELES).join(', ')}`)
    for (const [c, v] of Object.entries(NIVELES[elegido as Nivel].pone)) fijarAjuste(raiz, c, v, paraTodo)
    return
  }
  if (!Object.hasOwn(AJUSTES, clave)) throw new Error(`no existe el ajuste "${clave}"; hay: ${CLAVES.join(', ')}`)
  const { valores, rango } = AJUSTES[clave as Clave] as Ajuste
  if (valor !== 'auto' && !valido(clave as Clave, valor))
    throw new Error(`valor no válido para "${clave}": elige ${rango ? `un número de ${rango[0]} a ${rango[1]}` : valores.join(' o ')}, o "auto"`)
  guardar(raiz, clave, valor === 'auto' ? undefined : valor, paraTodo)
}

/** Con "aprobar uno" solo vale el goal que tocaba cuando se aprobó. */
export function goalAprobado(raiz: string, goal: string): boolean {
  if (ajuste(raiz, 'aprobar') !== 'uno') return true
  const marca = `${rutaPersonal(raiz, 'aprobados')}.goal`
  return existsSync(marca) && readFileSync(marca, 'utf8').trim() === goal
}

/** Lo que rige si ni la persona ni el plan dicen otra cosa. */
export const DEFECTOS: Partial<Record<Clave, string>> = {
    libertad: 'normal', permiso: 'dar',
    nuevos: '0', 'correr-nuevos': 'esperar', aprobar: 'todo', sesiones: 'misma', rama: 'actual', encadenar: 'seguido', preguntas: 'anotar', motor: 'goal',
    horas: '8', turnos: '0', intentos: '3', minutos: '30', uso: '90', ayudantes: '3', franja: 'si', panel: 'no', registro: 'si',
    previos: 'no', 'ganchos-git': 'no', 'al-abrir': 'confirmar', permitidos: 'seguros', 'eleccion-git': 'persona', guardia: 'estricta', control: 'si', documentar: 'si', memoria: 'si', revisor: 'normal', hechos: 'saltar', investigar: 'preguntar', sobrantes: 'preguntar', 'tareas-min': '10', 'largas-min': '4', 'goal-corto': 'juntar', 'tareas-max': '20', tamano: 'avisar', sinuso: 'parar', seguidos: '0', reanudar: 'si', avisos: 'si',
}

/** El valor que rige ahora y de dónde sale. */
function vigente(raiz: string, clave: Clave): [valor: string, origen: string] {
  if (clave === 'libertad') return [nivel(raiz), '']
  if (clave === 'git') return [modoGit(raiz) ?? '', modoGit(raiz) ? 'elegido' : 'sin elegir']
  if (clave === 'modelos') {
    const m = modelos(raiz)
    if (m.fuente === NO_TOCAR) return [NO_TOCAR, 'elegido']
    if (m.fuente === 'defecto') return [m.model ?? '', '']
    return [m.model ?? '', m.fuente ? `de ${m.fuente}` : 'sin definir']
  }
  const elegido = ajuste(raiz, clave)
  if (elegido) return [elegido, 'elegido']
  const plan: Partial<Plan> = leerJson(rutas(raiz).plan) ?? {}
  const delPlan: Partial<Record<Clave, unknown>> = {
    encadenar: plan.flujo?.encadenar,
    preguntas: plan.flujo?.preguntas,
    motor: plan.flujo?.motor,
    nuevos: plan.continuacion?.maxGoals,
    'correr-nuevos': plan.continuacion && !ajuste(raiz, 'nuevos') ? 'ejecutar' : undefined,
    uso: plan.limites?.usoMaximo,
    horas: plan.limites?.horasTotales,
    intentos: plan.limites?.intentos,
    minutos: plan.limites?.minutosPorTurno,
  }
  if (delPlan[clave] !== undefined) return [String(delPlan[clave]), 'del plan']
  // Sin elegir las dudas: se anotan solo si los goals corren seguidos.
  if (clave === 'preguntas') return [String(delPlan.encadenar ?? ajuste(raiz, 'encadenar') ?? 'seguido') === 'seguido' ? 'anotar' : 'permitir', '']
  return [DEFECTOS[clave] ?? '', '']
}

/** El tamaño de goal que rige en este proyecto. */
export const tamanoGoal = (raiz: string) => ({
  min: Number(ajuste(raiz, 'tareas-min') ?? 10),
  max: Number(ajuste(raiz, 'tareas-max') ?? 20),
  largas: Number(ajuste(raiz, 'largas-min') ?? 4),
  corto: ajuste(raiz, 'goal-corto') ?? 'juntar',
  exigir: ajuste(raiz, 'tamano') === 'exigir',
})

/** Cuántos subagentes a la vez; null: hlry no dice cuántos. */
export function ayudantesDe(raiz: string): number | null {
  const valor = ajuste(raiz, 'ayudantes')
  return valor === NO_TOCAR ? null : Number(valor ?? DEFECTOS.ayudantes)
}

/** Los valores vigentes, para el panel de Claude Code. */
export const valoresVigentes = (raiz: string) => Object.fromEntries(CLAVES.map(c => [c, vigente(raiz, c)[0]]))

const UNIDADES: Partial<Record<Clave, (v: string) => string>> = { seguidos: v => (v === '0' ? 'sin tope' : v), nuevos: v => (v === '0' ? 'ninguno' : v), horas: v => `${v} h`, turnos: v => (v === '0' ? 'sin tope' : v), minutos: v => `${v} min`, uso: v => `${v} %` }

export function verAjustes(raiz: string, color = false): string {
  const pinta = (codigo: string, texto: string) => (color ? `\x1b[${codigo}m${texto}\x1b[0m` : texto)
  const lineas: string[] = []
  let grupo = ''
  CLAVES.forEach((clave, i) => {
    const def = AJUSTES[clave] as Ajuste
    if (def.grupo !== grupo) {
      grupo = def.grupo
      lineas.push('', ` ${pinta('1', grupo)}`)
    }
    const [valor, origen] = vigente(raiz, clave)
    const casillas = def.rango
      ? pinta('32', UNIDADES[clave]?.(valor) ?? valor)
      : def.valores.map(v => (v === valor ? pinta('32', `● ${v}`) : pinta('90', `○ ${v}`))).join('  ')
    lineas.push(`  ${pinta('90', String(i + 1).padStart(2))}  ${clave.padEnd(11)} ${casillas}${origen ? pinta('90', `   · ${origen}`) : ''}`)
    if (clave === 'libertad') for (const [n, { resumen }] of Object.entries(NIVELES)) lineas.push(pinta('90', `       ${n}: ${resumen}`))
  })
  return lineas.slice(1).join('\n')
}

export const MODOS_GIT_DICHOS = { subir: 'hlry hará commit y push', commit: 'hlry hará commit, sin push', no: '', preguntar: 'te preguntará al lanzar' } as const
