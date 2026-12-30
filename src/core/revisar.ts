// Revisión de un goal por una sesión aparte, de solo lectura, que lanza hlry y no la IA que trabajó.
import './entorno.ts'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { argumentos, interpretar } from '../adapters/claude.ts'
import { interpretarAgy } from '../adapters/agy.ts'
import { anotar, rutas } from './estado.ts'
import { limpiar } from './diagnostico.ts'
import { carpetaSegura, escribir } from './exportar.ts'
import type { Goal, Plan } from './plan.ts'
import { join } from 'node:path'

export type Veredicto = { aprueba: boolean; texto: string }

export const encargo = (plan: Plan, goal: Goal, anterior = '') =>
  // Sin esto cada vuelta empieza de cero, encuentra cosas distintas y el goal no se cierra nunca.
  (anterior ? `Ya revisaste este goal y pediste cambios:\n${anterior.replace(/VEREDICTO:.*/g, '').trim().slice(-4000)}\nComprueba primero esos puntos. Pide CAMBIOS solo si alguno sigue sin corregirse o si hay un fallo grave; lo demás nuevo va como observación.\n\n` : '') +
  `Revisa sin modificar nada el goal "${goal.titulo}" (objetivo: ${plan.objetivo}). ` +
  `Tareas: ${goal.tareas.map(t => t.titulo).join('; ')}. Lee lo producido y busca fallos que las comprobaciones no cubran: ` +
  'lo que falta, lo incoherente y lo hecho solo para pasar la prueba. Señala solo problemas concretos. ' +
  (Array.isArray(goal.revision)
    ? `Juzga además uno por uno estos criterios, con "cumple" o "no cumple" y la evidencia (archivo y cita): ${goal.revision.join(' | ')}. Un criterio sin evidencia no cumple y pide CAMBIOS. `
    : '') +
  'Las pruebas las fijó la persona y nadie puede cambiarlas: si son escasas, anótalo como observación, no como cambio. ' +
  'Pide CAMBIOS solo por un fallo grave (lo pedido falta o no funciona, se pierden datos, se abre un hueco de seguridad) o un criterio incumplido, que se pueda corregir sin tocar las pruebas. Lo menor va como observación y no impide aprobar. ' +
  'Termina con una única última línea: VEREDICTO: APRUEBA  o  VEREDICTO: CAMBIOS'

export const aprueba = (texto: string) => texto.trim().split('\n').at(-1)?.trim() === 'VEREDICTO: APRUEBA'

/** Devuelve null si no se pudo lanzar el revisor. */
export function revisarGoal(raiz: string, plan: Plan, goal: Goal, cli: 'claude' | 'agy' = 'claude', quedan = Infinity): Veredicto | null {
  const args = cli === 'claude' ? argumentos({ raiz, prompt: '', minutos: 8, soloLectura: true }) : ['--input-format', 'text', '--output-format', 'json', '--mode', 'plan']
  // HLRY_REVISOR evita que los hooks actúen dentro de la sesión del revisor.
  const guardada = join(raiz, '.hlry', 'revisiones', `${goal.id}.md`)
  // Solo si es de este plan y pidió cambios: una anterior al plan es de otro trabajo.
  const previa = existsSync(guardada) && statSync(guardada).mtimeMs > statSync(rutas(raiz).plan).mtimeMs ? readFileSync(guardada, 'utf8') : ''
  const anterior = previa && !aprueba(previa) ? previa : ''
  const r = spawnSync(cli, args, { cwd: raiz, input: encargo(plan, goal, anterior), encoding: 'utf8', timeout: Math.max(1000, Math.min(8 * 60_000, quedan)), env: { ...process.env, HLRY_REVISOR: '1' }, maxBuffer: 16 * 1024 * 1024 })
  // Para poder decir después por qué un goal quedó sin revisar.
  const fallo = (motivo: string) => (anotar(raiz, 'revisor_no_corrio', { goal: goal.id, motivo: limpiar(motivo).slice(0, 200) }), null)
  if (r.error) return fallo(r.error.message)
  const res = (cli === 'claude' ? interpretar : interpretarAgy)(r.status, r.stdout ?? '', r.stderr ?? '')
  if (!res.ok) return fallo(res.texto || 'el revisor no contestó')
  const dir = carpetaSegura(raiz, '.hlry', 'revisiones')
  escribir(join(dir, `${goal.id}.md`), res.texto + '\n')
  return { aprueba: aprueba(res.texto), texto: res.texto }
}
