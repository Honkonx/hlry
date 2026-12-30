// Busca claves en lo que se va a subir. Nunca devuelve el valor: solo dónde y de qué tipo.
import './entorno.ts'
import { spawnSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { opcionesGit } from './git-opciones.ts'

const PATRONES: [string, RegExp][] = [
  ['token de GitHub', /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/],
  ['token de npm', /\bnpm_[A-Za-z0-9]{36}/],
  ['token de GitLab', /\bglpat-[A-Za-z0-9_-]{20,}/],
  ['clave de API (sk-)', /\bsk-[A-Za-z0-9_-]{20,}/],
  ['clave de Google', /\bAIza[A-Za-z0-9_-]{30,}/],
  ['token de Slack', /\bxox[baprs]-[A-Za-z0-9-]{10,}/],
  ['clave de AWS', /\b(AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['clave de pago', /\b[sr]k_live_[A-Za-z0-9]{16,}/],
  ['clave privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['credencial en una URL', /:\/\/[^/\s:@'"]+:[^/\s:@'"]+@/],
  ['contraseña o clave escrita', /\b(password|passwd|secret|api_?key|token)["']?\s*[:=]\s*["'][^"'\s${}<>]{12,}["']/i],
]
// En archivos de configuración el valor va sin comillas.
const CONFIG = /\.(env|ini|ya?ml|toml|properties|conf|cfg)(\.[\w-]+)?$|(^|\/)\.env/i
const SIN_COMILLAS = /^\s*(export\s+)?[\w.-]*(password|passwd|secret|api_?key|token)["']?\s*[:=]\s*(?!["'$<{\[])[^\s#]{12,}\s*$/i
const NOMBRES = /(^|\/)(\.env(\.[\w-]+)?|id_rsa|id_ed25519|credentials\.json)$|\.(pem|key|p12|pfx|sqlite3?|db)$/i
const EJEMPLO = /\.(example|sample|ejemplo)$/i
const MAXIMO = 2 * 1024 * 1024

export const esArchivoSecreto = (nombre: string) => NOMBRES.test(nombre) && !EJEMPLO.test(nombre)

export type Hallazgo = { archivo: string; linea: number; tipo: string }

const enLinea = (archivo: string, linea: number, texto: string): Hallazgo[] => {
  const tipos = PATRONES.filter(([, re]) => re.test(texto)).map(([tipo]) => tipo)
  if (!tipos.length && CONFIG.test(archivo) && !EJEMPLO.test(archivo) && SIN_COMILLAS.test(texto.trimEnd())) tipos.push('contraseña o clave escrita')
  return tipos.map(tipo => ({ archivo, linea, tipo }))
}

// Sin los bytes nulos, un texto en UTF-16 (lo que escribe PowerShell con ">") se lee igual.
const lineas = (texto: string) => texto.replaceAll('\0', '').split(/\r?\n/)
const PESADO = 20 * 1024 * 1024

/** Nombres y contenido entero de estos archivos; lo que no se puede leer cuenta como hallazgo. */
export function revisarArchivos(raiz: string, archivos: string[]): Hallazgo[] {
  return archivos.flatMap(archivo => {
    const info = statSync(join(raiz, archivo), { throwIfNoEntry: false })
    const porNombre = NOMBRES.test(archivo) && !EJEMPLO.test(archivo) ? [{ archivo, linea: 0, tipo: 'archivo que no se sube' }] : []
    if (!info?.isFile()) return porNombre
    if (info.size > PESADO) return [{ archivo, linea: 0, tipo: 'sin revisar: pasa de 20 MB' }]
    return [...porNombre, ...lineas(readFileSync(join(raiz, archivo), 'utf8')).flatMap((t, i) => enLinea(archivo, i + 1, t))]
  })
}

/** Lo añadido en la salida de "git diff" o "git log -p". */
export function revisarDiff(diff: string): Hallazgo[] {
  let archivo = ''
  let linea = 0
  let cabecera = true
  const hallazgos: Hallazgo[] = []
  for (const t of lineas(diff)) {
    if (t.startsWith('diff --git ')) cabecera = true
    // Dentro de un bloque, "+++ x" es una línea añadida, no el nombre del archivo.
    else if (cabecera && t.startsWith('+++ ')) archivo = t.slice(4).replace(/\t$/, '').replace(/^"(.*)"$/, '$1').replace(/^b\//, '')
    else if (t.startsWith('@@')) (linea = Number(/\+(\d+)/.exec(t)?.[1] ?? 1) - 1), (cabecera = false)
    else if (t.startsWith('+')) hallazgos.push(...enLinea(archivo, ++linea, t.slice(1)))
  }
  return hallazgos
}

/** Por defecto mira lo preparado en git; con "todo", cada archivo que git no ignora. */
export function buscarSecretos(raiz: string, todo = false): Hallazgo[] {
  const git = (...args: string[]) => {
    const r = spawnSync('git', [...opcionesGit(raiz), ...args], { cwd: raiz, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    if (r.status !== 0) throw new Error('hace falta una carpeta con git')
    return r.stdout
  }
  const nombres = git(...(todo ? ['ls-files', '-co', '--exclude-standard', '-z'] : ['diff', '--cached', '--name-only', '--diff-filter=d', '--relative', '-z']))
    .split('\0')
    .filter(Boolean)
  const hallazgos: Hallazgo[] = nombres.filter(n => NOMBRES.test(n) && !EJEMPLO.test(n)).map(archivo => ({ archivo, linea: 0, tipo: 'archivo que no se sube' }))
  if (todo)
    for (const archivo of nombres) {
      const ruta = join(raiz, archivo)
      const info = statSync(ruta, { throwIfNoEntry: false })
      if (!info?.isFile()) continue
      if (info.size > MAXIMO) {
        hallazgos.push({ archivo, linea: 0, tipo: 'sin revisar: pasa de 2 MB' })
        continue
      }
      readFileSync(ruta, 'utf8').split('\n').forEach((t, i) => hallazgos.push(...enLinea(archivo, i + 1, t)))
    }
  else hallazgos.push(...revisarDiff(git('diff', '--cached', '-U0', '--no-color', '--relative', '--no-ext-diff', '--text')))
  return hallazgos
}
