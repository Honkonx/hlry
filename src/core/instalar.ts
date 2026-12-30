// Copia el kit a un proyecto. Nunca sobrescribe lo que ya existe.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { anotarKit, buscarKitAgents, rige } from './ajustes.ts'

export const RAIZ_HLRY = fileURLToPath(new URL('../../', import.meta.url))

export type Piezas = { rules: string[]; skills: string[]; agents: string[] }

export const PIEZAS = join(RAIZ_HLRY, 'kit/piezas')

/** El kit del producto: lo que haya en kit/piezas, sin listas aparte. */
export function leerPiezas(): Piezas {
  const nombres = (dir: string) => readdirSync(join(PIEZAS, dir)).map(n => n.replace(/\.md$/, '')).sort()
  return { rules: nombres('rules'), skills: nombres('skills'), agents: nombres('agents') }
}

/** Las reglas para quien usa solo el plugin, que no puede cargarlas como archivos. */
export function textoReglas(raiz: string): string {
  if (!existsSync(join(raiz, '.hlry'))) return ''
  const reglas = buscarKitAgents(raiz) ? [] : leerPiezas().rules.map(r => readFileSync(join(PIEZAS, 'rules', `${r}.md`), 'utf8').trim())
  // Sin plan no hay nada que lanzar: no se carga el texto.
  if (rige(raiz, 'control') === 'si' && existsSync(join(raiz, '.hlry/plan.json'))) reglas.push(TEXTO_CONTROL)
  return reglas.join('\n\n')
}

/** Lo que se le recuerda a la IA mientras el ajuste "control" está encendido. */
export const TEXTO_CONTROL = `# Lanzar cuando la persona lo pida
El ajuste "control" de hlry está encendido. Cuando pida, con las palabras que sea, que su plan se ejecute, arranque, continúe o se repita lo bloqueado ("dale", "hazlo ya", "ponte a ello", "córrelo", "sigue con los goals", "inténtalo otra vez"), pídeselo a hlry: en Claude Code con la herramienta lanzar, en agy con la orden "hlry pedir lanzar" (o "rehacer" para lo bloqueado). No preguntes antes si está segura ni le mandes escribir órdenes: la ventana de hlry es la confirmación y sale una sola. Si el plan no está terminado, termínalo y valídalo primero. Opinar, revisar o preguntar sobre el plan no es pedir que se ejecute.`

export function listar(origen: string): string[] {
  if (!statSync(origen).isDirectory()) return ['']
  return readdirSync(origen)
    .filter(n => n !== '__pycache__')
    .flatMap(n => listar(join(origen, n)).map(resto => (resto ? `${n}/${resto}` : n)))
}

/** Carpeta de piezas de cada herramienta. Las de agy y Codex no se han probado. */
export const CARPETAS = { claude: '.claude', agy: '.agents', codex: '.agents' } as const

export function instalar(destino: string, { conPiezas = false, para = 'claude' as keyof typeof CARPETAS } = {}): { copiados: string[]; omitidos: string[] } {
  const base = CARPETAS[para]
  if (!base) throw new Error(`herramienta desconocida: ${para}`)
  const piezas = leerPiezas()
  // Con kit-agents mandan sus reglas: no se duplican.
  const reglas = para === 'claude' && buscarKitAgents(destino) ? [] : piezas.rules
  const pares: [string, string][] = reglas.map(r => [join(PIEZAS, 'rules', `${r}.md`), `${base}/rules/${r}.md`])
  pares.push([join(RAIZ_HLRY, 'kit/plantillas/AGENTS.md'), 'AGENTS.md'])
  pares.push([join(RAIZ_HLRY, 'kit/plantillas/plan.json'), '.hlry/plan.ejemplo.json'])
  if (para === 'agy') pares.push([join(RAIZ_HLRY, 'kit/agy/hooks.json'), `${base}/hooks.json`], [join(RAIZ_HLRY, 'kit/agy/skill'), `${base}/skills/hlry`])
  if (conPiezas) {
    for (const s of piezas.skills) pares.push([join(PIEZAS, 'skills', s), `${base}/skills/${s}`])
    if (para === 'claude') for (const a of piezas.agents) pares.push([join(PIEZAS, 'agents', `${a}.md`), `${base}/agents/${a}.md`])
  }
  const copiados: string[] = []
  const omitidos: string[] = []
  for (const [desde, hacia] of pares)
    for (const resto of listar(desde)) {
      const relativa = resto ? `${hacia}/${resto}` : hacia
      const final = join(destino, relativa)
      if (existsSync(final)) {
        omitidos.push(relativa)
        continue
      }
      mkdirSync(dirname(final), { recursive: true })
      copyFileSync(resto ? join(desde, resto) : desde, final)
      copiados.push(relativa)
    }
  anotarKit(destino)
  return { copiados, omitidos }
}
