// Hook PreToolUse del plugin: guardia en la sesión interactiva. Con un goal vigilado
// guarda el goal; sin él, en un proyecto con plan, lo que solo decide la persona.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ajuste } from '../core/ajustes.ts'
import { apuntar, limpiar } from '../core/diagnostico.ts'
import { latido, rutaPersonal } from '../core/estado.ts'
import { entrar } from '../core/agentes.ts'
import { vigilancia } from '../core/vigilar.ts'
import { decidir, esDudoso, esLibre } from './guardia.ts'

let motivo: string | null = null
let enGoal = false
let entradaRaiz: string | undefined
let herramienta = ''
let hecha = ''
try {
  const entrada = JSON.parse(readFileSync(0, 'utf8') || '{}')
  entradaRaiz = entrada.cwd
  herramienta = entrada.tool_name ?? ''
  // Para saber después qué se negó; apuntar le quita las claves.
  hecha = String(entrada.tool_input?.command ?? entrada.tool_input?.file_path ?? '')
  const raices = [entrada.cwd, process.env.CLAUDE_PROJECT_DIR]
  // En "correr" y en el revisor mandan sus propias restricciones, pero una variable la pone
  // cualquiera: las reglas básicas de un proyecto con plan valen igual.
  const aparte = Boolean(process.env.HLRY_GUARDIA || process.env.HLRY_REVISOR)
  let vigilado = false
  for (const raiz of aparte ? [] : raices) {
    if (!raiz) continue
    const v = vigilancia(raiz, entrada.session_id)
    if (!v) continue
    vigilado = true
    enGoal = !v.entreGoals
    latido(raiz)
    motivo = /^(Agent|Task)$/.test(entrada.tool_name)
      ? entrar(entrada.session_id ?? 'sin-sesion')
      : entrada.tool_name === 'AskUserQuestion'
        ? v.sinPreguntas
          ? 'este goal corre sin supervisión, no preguntes: elige la opción más segura, di en tu respuesta qué has supuesto y sigue. Lo irreversible, de dinero, permisos, credenciales o publicación no se hace: se deja anotado. La persona puede volver a las preguntas con /hlry parar'
          : null
        : decidir({ raiz, protegidos: v.protegidos, sesion: true }, entrada)
    break
  }
  const conPlan = raices.find(r => r && existsSync(join(r, '.hlry', 'plan.json')))
  if (!vigilado && conPlan) motivo = decidir({ raiz: conPlan, protegidos: [], sesion: true, reposo: true }, entrada)
} catch (error) {
  // Con un goal vigilado, ante la duda se bloquea; sin él no se molesta a la persona.
  const texto = `la guardia no pudo evaluar: ${(error as Error).message}`
  const vigilando = [entradaRaiz, process.env.CLAUDE_PROJECT_DIR].some(r => r && existsSync(r) && existsSync(rutaPersonal(r, 'vigilancias')))
  if (vigilando) motivo = `${texto}; pide a la persona /hlry empezar para rehacer la vigilancia`
  else console.error(`hlry: ${texto}`)
}
if (motivo) {
  const raiz = [process.env.CLAUDE_PROJECT_DIR, entradaRaiz].find(r => r && existsSync(join(r, '.hlry')))
  let pregunta = false
  let pasa = false
  try {
    const modo = raiz ? ajuste(raiz, 'guardia') : undefined
    // Con un goal en marcha nunca se pregunta: se quedaría esperando.
    pregunta = !enGoal && esDudoso(motivo) && modo === 'normal'
    pasa = esLibre(motivo) && modo === 'libre'
    if (raiz) apuntar(raiz, pasa ? 'la guardia dejó pasar' : pregunta ? 'la guardia preguntó' : 'la guardia negó', `${herramienta}: ${motivo} · ${limpiar(hecha).slice(0, 200)}`)
  } catch {}
  if (pasa) {
    // Nada que decir: sigue el permiso normal de la herramienta.
  } else if (pregunta) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: `hlry duda: ${motivo}` } }))
  } else {
    const pista = !motivo.startsWith('la orden puede modificar ') ? ''
      : /modificar (\.claude|\.git|\.agents|la guardia)/.test(motivo) ? '. Esto lo relaja la persona con /hlry config guardia'
      : '. Para cambiar un archivo usa la herramienta de edición'
    console.error(`hlry: ${motivo}${pista}`)
    process.exit(2)
  }
}
