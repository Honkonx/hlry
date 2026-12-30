// Entender el pedido antes de planificar. La IA decide si ya sabe bastante o qué falta preguntar.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Adaptador } from '../adapters/tipos.ts'
import { RAIZ_HLRY } from './instalar.ts'

export type Tipo = {
  nombre: string
  senales: string[]
  extensiones: string[]
  preguntas: string[]
  capas: [string, string, string[]][]
  comprobar: string
  reglas: string[]
}
export type Pregunta = { texto: string; opciones: string[] }
export type Evaluacion = { tipo: string; suficiente: boolean; preguntas: Pregunta[] }

export const tipos = (): Record<string, Tipo> => JSON.parse(readFileSync(join(RAIZ_HLRY, 'kit/tipos.json'), 'utf8'))

/** Nombres de archivo de la carpeta, sin contenido, hasta dos niveles. */
export function inventario(raiz: string, hondo = 2): string[] {
  if (!existsSync(raiz)) return []
  return readdirSync(raiz, { withFileTypes: true })
    .filter(e => !e.name.startsWith('.') && !['node_modules', 'hlry-borrador', 'referencias', 'build', 'dist'].includes(e.name))
    .flatMap(e => (e.isDirectory() ? (hondo > 1 ? inventario(join(raiz, e.name), hondo - 1).map(f => `${e.name}/${f}`) : [`${e.name}/`]) : [e.name]))
    .slice(0, 80)
}

/** Pista sin IA: palabras de la idea y extensiones de lo que ya hay. */
export function detectarTipo(raiz: string, idea: string): string {
  const texto = idea.toLowerCase()
  const archivos = inventario(raiz)
  let mejor = 'software'
  let puntos = 0
  for (const [clave, t] of Object.entries(tipos())) {
    const p =
      t.senales.filter(s => new RegExp(`(^|[^\\p{L}])${s}(s|es)?($|[^\\p{L}])`, 'u').test(texto)).length * 3 +
      Math.min(2, archivos.filter(a => t.extensiones.includes(a.split('.').at(-1)!.toLowerCase())).length)
    if (p > puntos) [mejor, puntos] = [clave, p]
  }
  return mejor
}

export function interpretarEvaluacion(texto: string, porDefecto: string): Evaluacion {
  try {
    const d = JSON.parse(texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1))
    const preguntas: Pregunta[] = (d.preguntas ?? [])
      .filter((p: any) => typeof p?.texto === 'string')
      .slice(0, 5)
      .map((p: any) => ({ texto: p.texto, opciones: Array.isArray(p.opciones) ? p.opciones.map(String).slice(0, 4) : [] }))
    return { tipo: d.tipo in tipos() ? d.tipo : porDefecto, suficiente: d.suficiente === true || preguntas.length === 0, preguntas }
  } catch {
    // Sin una evaluación legible se pregunta lo propio del tipo: suponer sale más caro.
    return { tipo: porDefecto, suficiente: false, preguntas: tipos()[porDefecto]!.preguntas.map(t => ({ texto: t, opciones: [] })) }
  }
}

export async function evaluarPedido(raiz: string, idea: string, adaptador: Adaptador): Promise<Evaluacion> {
  const pista = detectarTipo(raiz, idea)
  const res = await adaptador.ejecutar({
    raiz,
    soloLectura: true,
    minutos: 5,
    prompt: [
      'Vas a planificar un proyecto, pero antes decide si ya sabes lo suficiente. No escribas archivos.',
      `Idea del usuario: ${idea}`,
      `Archivos que ya hay (solo nombres): ${inventario(raiz).join(', ') || 'ninguno'}`,
      `Tipos posibles: ${Object.entries(tipos()).map(([k, t]) => `${k} (${t.nombre})`).join(', ')}. Pista automática: ${pista}.`,
      'Suficiente significa que puedes fijar objetivo, resultado final, cómo se comprueba y qué queda fuera sin inventar nada importante. Lee los archivos del proyecto si aclaran algo; no preguntes lo que ya se ve.',
      'Si no basta, haz como mucho 5 preguntas, la más decisiva primero, propias de este tipo de proyecto, cada una con opciones y la recomendada en primer lugar.',
      'Responde solo con JSON: {"tipo":"...","suficiente":true,"preguntas":[{"texto":"...","opciones":["..."]}]}',
    ].join('\n\n'),
  })
  return interpretarEvaluacion(res.texto, pista)
}

/** Lo que el plan debe respetar según el tipo de proyecto. */
export function guia(tipo: string): string {
  const t = tipos()[tipo] ?? tipos().software!
  return [
    `Tipo de proyecto: ${t.nombre}.`,
    `Capas y áreas de partida (ajústalas): ${t.capas.map(([, n, a]) => `${n}: ${a.join(', ')}`).join('; ')}.`,
    `Cómo comprobar: ${t.comprobar}`,
    `Reglas: ${t.reglas.join(' ')}`,
  ].join('\n')
}
