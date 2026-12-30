// Ejecuta las comprobaciones: el único que decide si algo está hecho.
import './entorno.ts'
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CASILLAS } from './casillas.ts'
import { huella } from './estado.ts'
import type { Comprobacion } from './plan.ts'
import { opcionesGit } from './git-opciones.ts'

const CLI = fileURLToPath(new URL('../cli/hlry.ts', import.meta.url))

export type Resultado = { ok: boolean; resumen: string; salida: string; sinTiempo?: boolean }

// En Windows "pnpm" es un .cmd, que no arranca sin pasar por cmd.exe.
function lanzable(programa: string, args: string[]): [string, string[]] {
  if (process.platform !== 'win32' || /[\\/.]/.test(programa)) return [programa, args]
  for (const dir of (process.env.PATH ?? '').split(';').filter(Boolean))
    for (const ext of ['.exe', '.com', '.cmd', '.bat']) {
      const ruta = join(dir, programa + ext)
      if (!existsSync(ruta)) continue
      if (ext === '.exe' || ext === '.com') return [ruta, args]
      // cmd.exe interpreta símbolos: solo se admiten argumentos sin ellos.
      const raro = args.find(a => !/^[\w@.,:=\/\\*+-]*$/.test(a))
      if (raro !== undefined) throw new Error(`argumento no admitido para ${programa}${ext}: ${raro}`)
      return ['cmd.exe', ['/d', '/c', ruta, ...args]]
    }
  return [programa, args]
}

/** "limite" es la hora (ms) a la que hay que haber terminado, p. ej. por el tiempo de un hook. */
export function comprobar(raiz: string, lista: Comprobacion[], limite = Infinity): Resultado {
  const partes: string[] = []
  for (const { cmd, timeoutSeg = 600 } of lista) {
    const [programa, ...args] = cmd
    // Sin shell: el plan no puede encadenar órdenes por accidente.
    // NODE_TEST_CONTEXT haría que un "node --test" anidado saliera con 0 sin fallar.
    const env = { ...process.env }
    delete env.NODE_TEST_CONTEXT
    let orden: [string, string[]]
    try {
      // "hlry ..." se ejecuta con este mismo sistema, sin depender del PATH ni de cmd.exe.
      orden = programa === 'hlry' ? [process.execPath, [CLI, ...args]] : lanzable(programa!, args)
    } catch (error) {
      return { ok: false, resumen: `${cmd.join(' ')} -> no se ejecutó`, salida: (error as Error).message }
    }
    const queda = limite - Date.now()
    const agotado = { ok: false, sinTiempo: true, resumen: `${cmd.join(' ')} -> sin tiempo`, salida: '' }
    if (queda <= 0) return agotado
    const r = spawnSync(...orden, {
      cwd: raiz,
      env,
      encoding: 'utf8',
      timeout: Math.min(timeoutSeg * 1000, Math.ceil(queda)),
      maxBuffer: 16 * 1024 * 1024,
    })
    const salida = `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? r.error.message : ''}`.trim()
    const codigo = r.status ?? 'sin código'
    if (r.status !== 0 && queda < timeoutSeg * 1000 && Date.now() >= limite) return agotado
    partes.push(`${cmd.join(' ')} -> salida ${codigo}`)
    if (r.status !== 0) return { ok: false, resumen: partes.join('; '), salida: salida.slice(-4000) }
  }
  return { ok: true, resumen: partes.join('; '), salida: '' }
}

// Sin git: hash de cada archivo, sin dependencias ni estado.
function huellaArchivos(dir: string): string {
  return readdirSync(dir, { withFileTypes: true })
    .filter(e => !['.hlry', '.git', 'node_modules'].includes(e.name))
    .map(e => {
      const ruta = join(dir, e.name)
      if (ruta.replaceAll('\\', '/').endsWith(CASILLAS)) return ''
      if (e.isDirectory()) return huellaArchivos(ruta)
      return e.isFile() ? `${ruta} ${huella(ruta)}` : ruta
    })
    .join('\n')
}

/** Huella del trabajo según git; null si la carpeta no es un repositorio. */
export function huellaTrabajo(raiz: string): string | null {
  // El plan con casillas cambia solo: no es avance de la IA.
  const fuera = ['--', '.', ':!.hlry', `:!${CASILLAS}`]
  const git = (...args: string[]) => spawnSync('git', [...opcionesGit(raiz), ...args], { cwd: raiz, encoding: 'utf8' })
  const estado = git('status', '--porcelain', '--untracked-files=all', ...fuera)
  if (estado.status !== 0) return huellaArchivos(raiz)
  // status no muestra el contenido de lo no versionado: se añade su hash.
  const nuevos = git('ls-files', '--others', '--exclude-standard', '-z', ...fuera).stdout.split('\0').filter(Boolean)
  const hashes = nuevos.map(f => `${f} ${huella(join(raiz, f))}`).join('\n')
  return [estado.stdout, git('diff', '--no-ext-diff', '--no-textconv', ...fuera).stdout, git('diff', '--cached', '--no-ext-diff', '--no-textconv', ...fuera).stdout, hashes].join('\n')
}
