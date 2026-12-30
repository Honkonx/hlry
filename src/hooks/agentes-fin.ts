// Hook SubagentStop: libera un hueco del máximo de subagentes y deja constancia.
import { existsSync, readFileSync } from 'node:fs'
import { salir } from '../core/agentes.ts'
import { anotar, rutaPersonal } from '../core/estado.ts'

// En "correr" el aviso lo pone la propia sesión; el del plugin se aparta para no contar dos veces.
if (!process.env.HLRY_REVISOR && (process.argv[2] === 'correr') === Boolean(process.env.HLRY_GUARDIA)) {
  const d = JSON.parse(readFileSync(0, 'utf8') || '{}')
  salir(d.session_id ?? 'sin-sesion')
  if (d.cwd && existsSync(d.cwd) && existsSync(rutaPersonal(d.cwd, 'vigilancias'))) anotar(d.cwd, 'subagente_fin', {})
}
