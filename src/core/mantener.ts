// Actualizar y desinstalar lo que puso el instalador.
import './entorno.ts'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export type Instalado = { origen: string; bin: string; plugin: boolean; agy?: boolean }

const casa = () => process.env.HLRY_HOME ?? join(homedir(), '.hlry')
const registro = () => join(casa(), 'instalado.json')

export const apuntarInstalacion = (dato: Instalado) => writeFileSync(registro(), JSON.stringify(dato, null, 2) + '\n')

export function instalacion(): Instalado {
  if (!existsSync(registro())) throw new Error('no hay una instalación registrada; instala con node src/instalacion/instalar.ts')
  return JSON.parse(readFileSync(registro(), 'utf8'))
}

/** Vuelve a instalar desde la carpeta de origen; con jalar, hace antes "git pull --ff-only". */
export function actualizar(jalar = false): number {
  const { origen, bin, plugin, agy } = instalacion()
  if (!existsSync(join(origen, 'src/instalacion/instalar.ts'))) throw new Error(`ya no está la carpeta de origen: ${origen}`)
  if (jalar && spawnSync('git', ['pull', '--ff-only'], { cwd: origen, stdio: 'inherit' }).status !== 0) return 1
  return spawnSync(process.execPath, [join(origen, 'src/instalacion/instalar.ts'), '--bin', bin, ...(plugin ? ['--plugin'] : []), ...(agy ? ['--agy'] : [])], { stdio: 'inherit' }).status ?? 1
}

/** Con todo, borra además aprobaciones, estados y permisos. */
export function desinstalar(todo = false): string[] {
  const { bin, plugin, agy } = instalacion()
  const hecho: string[] = []
  if (plugin) {
    const claude = (...a: string[]) => spawnSync('claude', a, { stdio: 'inherit' }).status === 0
    if (claude('plugin', 'uninstall', 'hlry@hlry')) hecho.push('plugin quitado')
    claude('plugin', 'marketplace', 'remove', 'hlry')
  }
  if (agy && spawnSync('agy', ['plugin', 'uninstall', 'hlry'], { stdio: 'inherit' }).status === 0) hecho.push('plugin de agy quitado')
  for (const f of ['hlry', 'hlry.cmd']) {
    const ruta = join(bin, f)
    // Solo lo que escribió el instalador.
    const nuestro = join(casa(), 'app/src/cli/hlry.ts').replaceAll('\\', '/')
    if (existsSync(ruta) && readFileSync(ruta, 'utf8').includes(nuestro)) (rmSync(ruta), hecho.push(`borrado ${ruta}`))
  }
  const ajustes = join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'), 'settings.json')
  if (existsSync(ajustes)) {
    const d = JSON.parse(readFileSync(ajustes, 'utf8').replace(/^\uFEFF/, ''))
    if (/hlry\.ts" linea$/.test(d.statusLine?.command ?? '')) {
      delete d.statusLine
      writeFileSync(ajustes, JSON.stringify(d, null, 2) + '\n')
      hecho.push('línea de estado quitada')
    }
  }
  rmSync(todo ? casa() : join(casa(), 'app'), { recursive: true, force: true })
  hecho.push(todo ? `borrado ${casa()}` : `borrado ${join(casa(), 'app')} (aprobaciones y estados se conservan)`)
  return hecho
}
