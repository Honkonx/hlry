// Hook Stop del plugin. Solo actúa en proyectos donde se ejecutó "hlry vigilar".
import { readFileSync } from 'node:fs'
import { avisarSistema } from '../core/avisos.ts'
import { revisarGoal } from '../core/revisar.ts'
import { alParar } from '../core/vigilar.ts'

const avisos: string[] = []
let final = ''
let seguir: string | null = null
// La sesión del revisor no se vigila a sí misma.
if (!process.env.HLRY_REVISOR)
  try {
    const entrada = JSON.parse(readFileSync(0, 'utf8') || '{}')
    const raiz = entrada.cwd ?? process.cwd()
    seguir = alParar(raiz, Date.now(), entrada.session_id, t => avisos.push(t), (plan, goal, quedan) => revisarGoal(raiz, plan, goal, 'claude', quedan),
      // El hook tiene 3600 s en hooks.json; el resto queda para el revisor.
      3000, t => { final = t })
  } catch (error) {
    // Un fallo aquí no puede dejar la sesión atrapada, pero tampoco pasar en silencio.
    avisos.push(`la vigilancia falló y la sesión queda parada: ${(error as Error).message}`)
  }
if (avisos.length) avisarSistema(avisos.join(' · '))
const salida = {
  ...(seguir ? { decision: 'block', reason: seguir } : {}),
  ...(avisos.length || final ? { systemMessage: [avisos.length ? `hlry: ${avisos.join(' · ')}` : 'hlry', final].filter(Boolean).join('\n') } : {}),
}
if (Object.keys(salida).length) console.log(JSON.stringify(salida))
