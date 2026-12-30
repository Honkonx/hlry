// Instala hlry para este usuario: copia el paquete, crea la orden y, si se pide,
// registra el plugin en Claude Code (--plugin) o en agy (--agy), y la línea de estado (--barra).
// Volver a ejecutarlo actualiza.
import '../core/entorno.ts'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { ponerBarra } from '../core/barra.ts'
import { RAIZ_HLRY } from '../core/instalar.ts'
import { apuntarInstalacion } from '../core/mantener.ts'
import { construir } from './construir.ts'

const args = process.argv.slice(2)
const valor = (nombre: string) => (args.includes(nombre) ? args[args.indexOf(nombre) + 1] : undefined)

if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('hace falta Node 24 o superior')

const casa = process.env.HLRY_HOME ?? join(homedir(), '.hlry')
// Solo para agy: copia aparte, sin tocar la que Claude Code lee ni la orden "hlry".
const soloAgy = args.includes('--agy') && !args.includes('--plugin')
// La copia de Claude Code va sin los archivos de agy; con las dos, agy lleva la suya.
const app = construir(join(casa, soloAgy ? 'app-agy' : 'app'), { agy: soloAgy || !args.includes('--plugin') })
const deAgy = args.includes('--agy') && args.includes('--plugin') ? construir(join(casa, 'app-agy')) : app
const bin = resolve(valor('--bin') ?? join(homedir(), '.local', 'bin'))
const cli = join(app, 'src/cli/hlry.ts').replaceAll('\\', '/')
if (!soloAgy) {
  mkdirSync(bin, { recursive: true })
  writeFileSync(join(bin, 'hlry'), `#!/bin/sh\nexec node "${cli}" "$@"\n`)
  chmodSync(join(bin, 'hlry'), 0o755)
  if (process.platform === 'win32') writeFileSync(join(bin, 'hlry.cmd'), `@node "${cli}" %*\r\n`)
}

console.log(`paquete en ${app}\norden en ${join(bin, 'hlry')}`)
if (args.includes('--barra')) {
  const ajustes = soloAgy ? join(homedir(), '.gemini', 'antigravity-cli', 'settings.json') : join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'), 'settings.json')
  console.log(ponerBarra(ajustes, `node "${cli}" linea`) ? `línea de estado añadida en ${ajustes}` : 'ya había una statusLine; no se toca')
}
const claude = (...a: string[]) => spawnSync('claude', a, { stdio: 'inherit' }).status === 0
// Para "hlry actualizar" y "hlry desinstalar".
if (!soloAgy) apuntarInstalacion({ origen: RAIZ_HLRY, bin, plugin: args.includes('--plugin'), agy: args.includes('--agy') })
if (args.includes('--plugin')) {
  if (!claude('plugin', 'marketplace', 'add', app) || !claude('plugin', 'install', 'hlry@hlry')) process.exitCode = 1
}
if (args.includes('--agy') && spawnSync('agy', ['plugin', 'install', deAgy], { stdio: 'inherit' }).status !== 0) process.exitCode = 1
if (!args.includes('--plugin') && !args.includes('--agy')) console.log('para el plugin, repite con --plugin (Claude Code) o --agy (agy)')
if (!(process.env.PATH ?? '').split(process.platform === 'win32' ? ';' : ':').some(p => resolve(p || '.') === bin))
  console.log(`aviso: ${bin} no está en el PATH`)
