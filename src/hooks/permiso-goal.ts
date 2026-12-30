// Hook PermissionRequest del plugin: con un goal en marcha no hay quien conteste, así que
// ninguna petición de permiso se queda esperando: se niega, se anota y el goal sigue.
import { readFileSync } from 'node:fs'
import { anotar } from '../core/estado.ts'
import { vigilancia } from '../core/vigilar.ts'

const NEGADO = 'hlry: hay un goal en marcha y nadie va a contestar. No lo intentes por otra vía: anota lo que no pudiste hacer y por qué, y sigue con lo demás.'

try {
  const entrada = JSON.parse(readFileSync(0, 'utf8') || '{}')
  for (const raiz of [entrada.cwd, process.env.CLAUDE_PROJECT_DIR]) {
    const v = raiz ? vigilancia(raiz, entrada.session_id) : null
    if (!v) continue
    const pregunta = entrada.tool_name === 'AskUserQuestion' && !v.sinPreguntas
    if (!v.entreGoals && !pregunta) {
      // Negar va primero: si anotarlo falla, igual no se queda esperando.
      console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior: 'deny', message: NEGADO } } }))
      anotar(raiz, 'permiso_negado', { herramienta: String(entrada.tool_name ?? '') })
    }
    break
  }
} catch (error) {
  console.error(`hlry: ${(error as Error).message}`)
}
