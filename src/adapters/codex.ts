// Adaptador de Codex CLI (codex exec). NO probado contra un Codex instalado.
import type { Adaptador, Respuesta } from './tipos.ts'
import { lanzar } from './proceso.ts'

export function interpretarCodex(codigo: number | null, stdout: string, stderr: string): Respuesta {
  let texto = ''
  let sesion: string | undefined
  let fallo = ''
  for (const linea of stdout.split('\n')) {
    let e: any
    try {
      e = JSON.parse(linea)
    } catch {
      continue
    }
    if (e.type === 'thread.started') sesion = e.thread_id
    if (e.type === 'item.completed' && e.item?.type === 'agent_message') texto = String(e.item.text ?? '')
    if (e.type === 'turn.failed' || e.type === 'error') fallo = String(e.error?.message ?? e.message ?? 'fallo')
  }
  const ok = codigo === 0 && !fallo
  const todo = `${fallo} ${stderr}`
  return { ok, sesion, texto: ok ? texto : fallo || stderr.slice(-2000), limite: !ok && /usage limit|rate limit|429/i.test(todo) }
}

export const codex = (opciones: { modelo?: string } = {}): Adaptador => ({
  nombre: 'codex',
  ejecutar: p => {
    const args = ['exec', '--json', '--sandbox', p.soloLectura ? 'read-only' : 'workspace-write']
    if (opciones.modelo) args.push('-m', opciones.modelo)
    return lanzar('codex', [...args, '-'], p, interpretarCodex)
  },
})
