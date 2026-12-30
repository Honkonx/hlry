// Adaptador de Claude Code en modo sin interfaz (claude -p).
import { fileURLToPath } from 'node:url'
import { lanzar } from './proceso.ts'
import type { Adaptador, Peticion, Respuesta } from './tipos.ts'

// Textos tomados de la configuración de loopai; sin contrastar aún con un límite real.
const LIMITE = /You've (hit your|reached your)[^.]*limit|API Error: 429|out of usage credits/i

export function argumentos(p: Peticion, modelo?: string): string[] {
  const args = ['-p', '--output-format', 'json', '--permission-mode', p.soloLectura ? 'plan' : 'acceptEdits']
  if (modelo) args.push('--model', modelo)
  if (!p.soloLectura) {
    // La guardia va en la sesión, sin tocar la configuración del proyecto.
    const guardia = fileURLToPath(new URL('../hooks/guardia.ts', import.meta.url)).replaceAll('\\', '/')
    const fin = fileURLToPath(new URL('../hooks/agentes-fin.ts', import.meta.url)).replaceAll('\\', '/')
    const hooks = {
      PreToolUse: [{ matcher: 'Edit|MultiEdit|Write|NotebookEdit|Bash|PowerShell|Agent|Task', hooks: [{ type: 'command', command: `node "${guardia}"` }] }],
      SubagentStop: [{ hooks: [{ type: 'command', command: `node "${fin}" correr` }] }],
    }
    args.push('--settings', JSON.stringify({ hooks }))
    if (p.permitidos?.length) args.push('--allowedTools', p.permitidos.join(','))
    args.push('--disallowedTools', 'Bash(git push *),PowerShell(git push *)')
  }
  return args
}

export function interpretar(codigo: number | null, stdout: string, stderr: string): Respuesta {
  let json: any
  try {
    json = JSON.parse(stdout)
  } catch {
    const texto = (stderr || stdout).trim().slice(-2000)
    return { ok: false, texto, limite: LIMITE.test(texto) }
  }
  const texto = String(json.result ?? '')
  const ok = codigo === 0 && json.is_error !== true
  return { ok, texto, sesion: json.session_id, limite: !ok && LIMITE.test(`${texto}\n${stderr}`) }
}

export function claude(opciones: { modelo?: string } = {}): Adaptador {
  return {
    nombre: 'claude',
    ejecutar: p =>
      lanzar('claude', argumentos(p, opciones.modelo), p, interpretar, {
        HLRY_GUARDIA: JSON.stringify({ raiz: p.raiz, protegidos: p.protegidos ?? [], archivos: p.archivos }),
      }),
  }
}
