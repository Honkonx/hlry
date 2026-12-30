// PreToolUse de agy. Sus hooks fallan abiertos: para negar hay que responder "deny" y salir con 0.
import { existsSync, lstatSync, realpathSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { vigilancia } from '../core/vigilar.ts'
import { ajuste } from '../core/ajustes.ts'
import { latido } from '../core/estado.ts'
import { apuntar, limpiar } from '../core/diagnostico.ts'
import { decidir, esDudoso, esLibre, type Regla } from './guardia.ts'
import { tienePermisoAgy } from '../core/abrir.ts'
import { pedir, reescribir } from './dialogo-agy.ts'

// Lo que solo lee puede mirar las pruebas y el estado.
const LECTURA = new Set(['read_file', 'view_file', 'list_dir', 'grep_search', 'search_web', 'list_resources', 'read_resource'])
const ESCRITURA = new Set(['write_file', 'edit_file', 'write_to_file', 'replace_file_content', 'multi_replace_file_content'])

const CON_PERMISO = /^(run_command|search_web|read_url_content|write_file|edit_file|write_to_file|replace_file_content|multi_replace_file_content)$/

// La ruta real, aunque el archivo aún no exista. null si no se puede saber dónde
// acabaría la escritura: un enlace roto se resolvería de formas distintas.
const real = (ruta: string): string | null => {
  try {
    return realpathSync.native(ruta)
  } catch {
    if (lstatSync(ruta, { throwIfNoEntry: false })?.isSymbolicLink()) return null
    const padre = dirname(ruta) === ruta ? null : real(dirname(ruta))
    return padre === null ? null : join(padre, basename(ruta))
  }
}
// Ante la duda (también con "..") está fuera, y agy pregunta.
const dentro = (raiz: string, ruta: string) => {
  if (ruta.split(/[\\/]/).includes('..')) return false
  const destino = real(resolve(raiz, ruta))
  return destino !== null && destino.toLowerCase().startsWith(String(real(resolve(raiz))).toLowerCase() + sep)
}

// Los textos ya decodificados: en JSON un salto de línea se escribe "\\n" y no cuenta como espacio.
const textos = (v: unknown): string[] => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(textos) : [])

export function guardiaAgy(texto: string): string {
  const negar = (motivo: string) => JSON.stringify({ decision: 'deny', reason: `hlry: ${motivo}` })
  try {
    const d = JSON.parse(texto || '{}')
    const raiz = d.workspacePaths?.[0] ?? d.cwd ?? process.cwd()
    if (d.toolCall?.name === 'ask_question') {
      const propia = reescribir(d)
      if (propia) return propia
    }
    // "hlry pedir" no se ejecuta: hlry lo recoge y prepara la ventana que contesta la persona.
    const pide = d.toolCall?.name === 'run_command' && /^\s*hlry\s+pedir\s+(lanzar|rehacer)\s*$/.exec(String(d.toolCall.args?.CommandLine ?? ''))
    if (pide) return negar(pedir(d, raiz, pide[1]!))
    // El registro de la conversación prueba quién escribió: la IA no lo toca ni llama al gancho que lo lee.
    if (!LECTURA.has(d.toolCall?.name) && /\.system_generated|gancho-agy-orden|orden-agy\.ts|dialogo-agy/i.test(JSON.stringify(d.toolCall?.args ?? {})) && (d.toolCall?.name === 'run_command' || /\.system_generated/i.test(JSON.stringify(d.toolCall?.args))))
      return negar('eso lo usa hlry para saber qué escribió la persona')
    // Mandar un mensaje o programar una orden de hlry sería hacerse pasar por la persona.
    const pedida = d.toolCall?.name
    if (!LECTURA.has(pedida) && !ESCRITURA.has(pedida) && pedida !== 'run_command' && textos(d.toolCall?.args).some(t => /\/goal\s+hlry\b|\bhlry(:hlry)?\s+(aprobar|empezar|seguir|parar|cola|archivar|config|permisos|git|modelos|reintentar)\b/i.test(t)))
      return negar('las órdenes /hlry las escribe la persona')
    // Abrir otro agy con el encargo lanzaría el plan de cualquier carpeta, tenga o no plan esta.
    const formas = textos(d.toolCall?.args).flatMap(t => {
      const s = t.replace(/["'^\x60]/g, '')
      return [s.replace(/\\/g, ''), s.replace(/\\/g, '/')]
    })
    if (pedida === 'run_command' && formas.some(t => /\/goal[\s/]+hlry\b/i.test(t)) && formas.some(t => /(^|[\s;&|(\/=])agy(\.(exe|cmd|bat|ps1))?(?![\w.-])/i.test(t)))
      return negar('las órdenes /hlry las escribe la persona')
    const orden = process.env.HLRY_GUARDIA
    const v = orden ? null : vigilancia(raiz, d.conversationId)
    if (v) latido(raiz)
    const enGoal = Boolean(orden || (v && !v.entreGoals))
    // Sin goal en marcha, en un proyecto con plan sigue rigiendo lo que solo decide la persona.
    const regla: Regla | null = orden
      ? JSON.parse(orden)
      : v
        ? { raiz, protegidos: v.protegidos, sesion: true }
        : existsSync(join(raiz, '.hlry/plan.json'))
          ? { raiz, protegidos: [], sesion: true, reposo: true }
          : null
    if (!regla) return JSON.stringify({ decision: 'allow' })
    const { name, args = {} } = d.toolCall ?? {}
    if (LECTURA.has(name)) return JSON.stringify({ decision: 'allow' })
    let entradas: { tool_name: string; tool_input: Record<string, unknown> }[]
    if (name === 'run_command') {
      if (typeof args.CommandLine !== 'string') return negar('no veo qué orden se quiere ejecutar')
      entradas = [{ tool_name: 'Bash', tool_input: { command: args.CommandLine } }]
    } else {
      // Se revisa toda ruta que venga, se llame como se llame el argumento.
      const destinos = Object.entries(args).filter(([k, v]) => /path|file|dir|uri|destino/i.test(k) && typeof v === 'string') as [string, string][]
      if (ESCRITURA.has(name) && !destinos.some(([k]) => /^(Path|TargetFile|AbsolutePath)$/.test(k))) return negar(`no veo en qué archivo escribe ${name}`)
      entradas = destinos.map(([, v]) => ({ tool_name: 'Write', tool_input: { file_path: /^file:/i.test(v) ? fileURLToPath(v) : v } }))
    }
    let duda = ''
    const hecha = String(args.CommandLine ?? args.Path ?? args.TargetFile ?? args.AbsolutePath ?? '')
    for (const e of entradas) {
      const motivo = decidir(regla, e)
      if (!motivo) continue
      if (esLibre(motivo) && ajuste(raiz, 'guardia') === 'libre') {
        apuntar(raiz, 'la guardia dejó pasar', `${name}: ${motivo} · ${limpiar(hecha).slice(0, 200)}`)
        continue
      }
      // Con un goal en marcha no hay quien conteste: se niega y el goal sigue.
      const pregunta = !enGoal && esDudoso(motivo) && ajuste(raiz, 'guardia') === 'normal'
      apuntar(raiz, pregunta ? 'la guardia preguntó' : 'la guardia negó', `${name}: ${motivo} · ${limpiar(hecha).slice(0, 200)}`)
      if (!pregunta) return negar(motivo)
      duda = motivo
    }
    if (duda) return JSON.stringify({ decision: 'force_ask', reason: `hlry duda: ${duda}` })
    // Con permiso dado, agy no pregunta por lo que la guardia deja pasar.
    const fuera = ESCRITURA.has(name) && entradas.some(e => !dentro(raiz, String(e.tool_input.file_path)))
    return JSON.stringify({ decision: CON_PERMISO.test(name ?? '') && !fuera && tienePermisoAgy(raiz) ? 'auto_approve' : 'allow' })
  } catch (error) {
    return negar(`la guardia no pudo evaluar: ${(error as Error).message}`)
  }
}
