// Hook Stop de agy: la misma vigilancia que en Claude Code, con otra forma de entrada y salida.
import { avisarSistema } from '../core/avisos.ts'
import { revisarGoal } from '../core/revisar.ts'
import { alParar } from '../core/vigilar.ts'
import { trasParar } from './dialogo-agy.ts'

export function paradaAgy(texto: string): string {
  let seguir: string | null = null
  try {
    if (process.env.HLRY_REVISOR) return JSON.stringify({ decision: 'stop' })
    const d = JSON.parse(texto || '{}')
    // Con trabajo en segundo plano todavía no ha terminado; un turno cancelado lo paró la persona.
    if (d.fullyIdle !== false && d.terminationReason !== 'USER_CANCELED' && d.terminationReason !== 'ERROR')
    {
      const raiz = d.workspacePaths?.[0] ?? d.cwd ?? process.cwd()
      const avisar = (t: string) => (console.error(`hlry: ${t}`), avisarSistema(t))
      seguir = alParar(raiz, Date.now(), d.conversationId, avisar, (plan, goal, quedan) => revisarGoal(raiz, plan, goal, 'agy', quedan))
      seguir ??= trasParar(raiz, String(d.conversationId ?? ''))
    }
  } catch (error) {
    console.error(`hlry: la vigilancia falló: ${(error as Error).message}`)
  }
  return JSON.stringify(seguir ? { decision: 'continue', reason: seguir } : { decision: 'stop' })
}
