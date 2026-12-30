// Lanza un CLI con el prompt por stdin y un tope de tiempo.
import '../core/entorno.ts'
import { spawn, spawnSync } from 'node:child_process'
import type { Peticion, Respuesta } from './tipos.ts'

export type Interprete = (codigo: number | null, stdout: string, stderr: string) => Respuesta

export function lanzar(programa: string, args: string[], p: Peticion, interpretar: Interprete, env: Record<string, string> = {}): Promise<Respuesta> {
  return new Promise(resolver => {
    const hijo = spawn(programa, args, { cwd: p.raiz, env: { ...process.env, ...env } })
    let stdout = ''
    let stderr = ''
    const corte = setTimeout(() => {
      // En Windows hay que cerrar el árbol del proceso que hemos lanzado.
      if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(hijo.pid), '/t', '/f'])
      else hijo.kill('SIGKILL')
    }, p.minutos * 60_000)
    hijo.stdout.on('data', d => (stdout += d))
    hijo.stderr.on('data', d => (stderr += d))
    hijo.stdin.on('error', () => {})
    hijo.on('error', e => {
      clearTimeout(corte)
      resolver({ ok: false, texto: e.message, noDisponible: true })
    })
    hijo.on('close', codigo => {
      clearTimeout(corte)
      resolver(interpretar(codigo, stdout, stderr))
    })
    // El prompt va por stdin: en Windows los argumentos tienen un límite corto.
    hijo.stdin.end(p.prompt)
  })
}
