// Adaptador de agy (Antigravity CLI).
import type { Adaptador, Respuesta } from './tipos.ts'
import { lanzar } from './proceso.ts'

export function interpretarAgy(codigo: number | null, stdout: string, stderr: string): Respuesta {
  try {
    const j = JSON.parse(stdout)
    const texto = String(j.response ?? j.error ?? '')
    // Un exit 0 no basta: agy puede denegar acciones y salir con 0.
    const ok = codigo === 0 && j.status === 'SUCCESS'
    return { ok, texto, sesion: j.conversation_id, limite: !ok && /quota|rate limit|429/i.test(`${texto} ${stderr}`) }
  } catch {
    const texto = (stderr || stdout).trim().slice(-2000)
    return { ok: false, texto, limite: /quota|rate limit|429/i.test(texto) }
  }
}

export const agy = (opciones: { modelo?: string } = {}): Adaptador => ({
  nombre: 'agy',
  ejecutar: p => {
    const args = ['--input-format', 'text', '--output-format', 'json', '--mode', p.soloLectura ? 'plan' : 'accept-edits']
    if (opciones.modelo) args.push('--model', opciones.modelo)
    // La guardia de agy es el hook del proyecto (instalar --para agy); esto le dice qué proteger.
    const env: Record<string, string> = p.soloLectura ? {} : { HLRY_GUARDIA: JSON.stringify({ raiz: p.raiz, protegidos: p.protegidos ?? [], archivos: p.archivos }) }
    return lanzar('agy', args, p, interpretarAgy, env)
  },
})
