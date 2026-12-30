// La biblioteca de piezas: la encuesta dice qué instalar y solo eso se copia al
// proyecto. Nunca pisa lo que ya haya.
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { listar, RAIZ_HLRY } from './instalar.ts'

export const BIBLIOTECA = join(RAIZ_HLRY, 'biblioteca')

type Piezas = { reglas: string[]; skills: string[]; ayudantes?: string[] }
type Opcion = Piezas & { extra?: Partial<Piezas> }
export type Pregunta = { id: string; pregunta: string; opciones: (Opcion & { texto: string })[] }
type Encuesta = { siempre: Opcion; preguntas: Pregunta[] }
/** Por pregunta, el número de la opción elegida. */
export type Respuestas = Record<string, number>
export type Para = 'claude' | 'agy'

export function encuesta(): Encuesta {
  const ruta = join(BIBLIOTECA, 'encuesta.json')
  if (!existsSync(ruta)) throw new Error('esta instalación de hlry no trae la biblioteca')
  return JSON.parse(readFileSync(ruta, 'utf8'))
}

// Lo que no dice nada sobre si el proyecto ya está empezado.
const APARTE = new Set(['.git', '.hlry', '.memory', '.claude', '.agents', 'README.md', 'LICENSE', '.gitignore', 'AGENTS.md', 'CLAUDE.md'])

/** Lo que se ve en los archivos; lo que no, se pregunta. */
export function deducir(raiz: string): Respuestas {
  const hay = (...n: string[]) => n.some(x => existsSync(join(raiz, x)))
  const r: Respuestas = {}
  if (readdirSync(raiz).some(n => !APARTE.has(n))) r.estado = 1
  if (hay('project.godot', 'ProjectSettings')) r.tipo = 1
  else if (hay('package.json', 'pyproject.toml', 'Cargo.toml', 'go.mod', 'pom.xml', 'build.gradle', 'index.html')) r.tipo = 0
  if (hay('.memory')) r.memoria = 0
  return r
}

/** Las preguntas que faltan. Con "todas", también las que se pudieron deducir. */
export const pendientes = (raiz: string, todas = false): Pregunta[] => {
  const sabidas = todas ? {} : deducir(raiz)
  return encuesta().preguntas.filter(p => !(p.id in sabidas))
}

/** La primera opción de cada pregunta es la recomendada; lo deducido manda. */
export const recomendadas = (raiz: string): Respuestas => ({ ...Object.fromEntries(encuesta().preguntas.map(p => [p.id, 0])), ...deducir(raiz) })

export function elegir(respuestas: Respuestas): Required<Piezas> {
  const { siempre, preguntas } = encuesta()
  const elegidas: Opcion[] = [siempre, ...preguntas.map(p => {
    const n = respuestas[p.id]
    if (n === undefined) return { reglas: [], skills: [] }
    const opcion = p.opciones[n]
    if (!opcion) throw new Error(`respuesta no válida en "${p.id}"`)
    return opcion
  })]
  const todo = respuestas.amplitud === 1
  const juntar = (k: keyof Piezas) => elegidas.flatMap(o => [...(o[k] ?? []), ...(todo ? (o.extra?.[k] ?? []) : [])])
  const ayudantes = juntar('ayudantes')
  // Un agente no sirve sin las skills y reglas que nombra: entran con él.
  const textos = ayudantes.map(a => readFileSync(origenAgente(a, 'claude'), 'utf8')).join('\n')
  const nombradas = (tipo: string) => [...textos.matchAll(new RegExp(`\\b${tipo} \`([a-z0-9-]+)\``, 'gi'))].map(m => m[1]!)
  const unicas = (lista: string[]) => [...new Set(lista)].sort()
  return { reglas: unicas([...juntar('reglas'), ...nombradas('regla')]), skills: unicas([...juntar('skills'), ...nombradas('skill')]), ayudantes: unicas(ayudantes) }
}

const origenAgente = (id: string, para: Para) => join(BIBLIOTECA, para, 'agents', `${id}.md`)

const carpeta = (para: Para) => (para === 'agy' ? '.agents' : '.claude')

function origenRegla(id: string): string {
  const ruta = ['base', 'opcionales'].map(g => join(BIBLIOTECA, 'rules', g, `${id}.md`)).find(existsSync)
  if (!ruta) throw new Error(`no existe la regla "${id}" en la biblioteca`)
  return ruta
}

// Reglas que solo valen al tocar ciertos archivos. Lo demás se carga siempre: no se ahorra quitando protección.
const CODIGO = ['ts', 'tsx', 'js', 'jsx', 'py', 'go', 'rs', 'java', 'kt', 'c', 'cpp', 'cs', 'php', 'rb', 'swift', 'sh', 'ps1', 'lua', 'dart', 'vue', 'svelte', 'html', 'css', 'sql'].map(e => `**/*.${e}`)
const ACOTADAS: Record<string, { archivos: string[]; cuando: string }> = { codigo: { archivos: CODIGO, cuando: 'Código limpio al editar código.' } }

function cabecera(id: string, para: Para): string {
  const a = ACOTADAS[id]
  if (para === 'claude') return a ? `---\npaths:\n${a.archivos.map(g => `  - "${g}"\n`).join('')}---\n` : ''
  return a ? `---\ntrigger: glob\nglobs: "${a.archivos.join(', ')}"\ndescription: ${a.cuando}\n---\n` : '---\ntrigger: always_on\n---\n'
}

// Nada se escribe a través de un enlace que traiga el proyecto.
function enlazado(raiz: string, relativa: string): boolean {
  let ruta = raiz
  return relativa.split('/').some(parte => {
    ruta = join(ruta, parte)
    try {
      return lstatSync(ruta).isSymbolicLink()
    } catch {
      return false
    }
  })
}

/** Copia la selección. Una regla o una skill que ya está se deja entera como está. */
export function instalarDeBiblioteca(raiz: string, piezas: Piezas, para: Para = 'claude'): { puestas: string[]; yaEstaban: string[] } {
  const base = carpeta(para)
  const puestas: string[] = []
  const yaEstaban: string[] = []
  // Las reglas son las mismas para todas: solo cambia su carpeta. Las skills y los agentes ya vienen por herramienta.
  const escribir = (origen: string, relativa: string, cabecera = '') => {
    const destino = join(raiz, relativa)
    mkdirSync(dirname(destino), { recursive: true })
    const dato = cabecera ? cabecera + readFileSync(origen, 'utf8') : readFileSync(origen)
    writeFileSync(destino, dato, { flag: 'wx' })
  }
  const poner = (nombre: string, relativa: string, copiar: () => void) => {
    if (enlazado(raiz, relativa) || existsSync(join(raiz, relativa))) return yaEstaban.push(nombre)
    copiar()
    puestas.push(nombre)
  }
  for (const id of piezas.reglas) {
    const relativa = `${base}/rules/${id}.md`
    poner(`regla ${id}`, relativa, () => escribir(origenRegla(id), relativa, cabecera(id, para)))
  }
  for (const id of piezas.skills) {
    const origen = join(BIBLIOTECA, para, 'skills', id)
    const relativa = `${base}/skills/${id}`
    poner(`skill ${id}`, relativa, () => {
      for (const resto of listar(origen)) escribir(join(origen, resto), `${relativa}/${resto}`)
    })
  }
  for (const id of piezas.ayudantes ?? []) {
    const relativa = `${base}/agents/${id}.md`
    poner(`agente ${id}`, relativa, () => escribir(origenAgente(id, para), relativa))
  }
  return { puestas, yaEstaban }
}

/** Lo que la persona lee antes de decir que sí. Corto: cabe en una ventana. */
export function resumenDeEleccion(raiz: string, piezas: Piezas, para: Para = 'claude'): string {
  return [
    `Se copian a ${carpeta(para)}/ de este proyecto, sin pisar lo que ya esté:`,
    `Reglas (${piezas.reglas.length}, se cargan siempre; la de codigo, solo al tocar código): ${piezas.reglas.join(', ')}`,
    `Skills (${piezas.skills.length}, se abren al usarlas): ${piezas.skills.join(', ')}`,
    ...(piezas.ayudantes?.length ? [`Agentes (${piezas.ayudantes.length}): ${piezas.ayudantes.join(', ')}`] : []),
  ].join('\n')
}
