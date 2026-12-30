// ¿Las comprobaciones detectan algo? Se estropea el trabajo a propósito, se comprueba y se restaura.
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { pruebasDe } from './blindaje.ts'
import { comprobar } from './comprobar.ts'
import { cargarEstado } from './estado.ts'
import type { Plan, Tarea } from './plan.ts'

const CAMBIOS: [RegExp, string][] = [
  [/===/, '!=='], [/==/, '!='], [/!==/, '==='], [/<=/, '>'], [/>=/, '<'], [/&&/, '||'], [/\|\|/, '&&'],
  [/\btrue\b/, 'false'], [/\bfalse\b/, 'true'], [/ \+ /, ' - '], [/ - /, ' + '], [/ \* /, ' + '], [/\breturn (?!;)/, 'return null && '],
]

export function mutaciones(texto: string, esCodigo: boolean, maximo = 6): string[] {
  if (!esCodigo) return texto.length > 20 ? [texto.slice(0, Math.floor(texto.length / 2))] : ['']
  return CAMBIOS.filter(([p]) => p.test(texto)).map(([p, por]) => texto.replace(p, por)).slice(0, maximo)
}

const archivosDe = (ruta: string): string[] =>
  !existsSync(ruta) ? [] : statSync(ruta).isDirectory() ? readdirSync(ruta).filter(n => n !== 'node_modules').flatMap(n => archivosDe(join(ruta, n))) : [ruta]

/** Lo que la tarea produjo: sus "archivos" o, si no los declara, lo que importan sus pruebas. */
export function productos(raiz: string, tarea: Tarea): string[] {
  const pruebas = new Set([...pruebasDe([tarea]), ...(tarea.protege ?? [])].map(p => resolve(raiz, p)))
  const declarados = (tarea.archivos ?? []).flatMap(a => archivosDe(resolve(raiz, a)))
  const importados = [...pruebas].filter(existsSync).flatMap(p =>
    [...readFileSync(p, 'utf8').matchAll(/from ['"](\.[^'"]+)['"]/g)].map(m => resolve(dirname(p), m[1]!)),
  )
  const delTexto = tarea.comprobacion.filter(c => c.cmd[0] === 'hlry' && c.cmd[1] === 'texto').map(c => resolve(raiz, c.cmd[2] ?? ''))
  return [...new Set([...declarados, ...importados, ...delTexto])].filter(p => !pruebas.has(p) && existsSync(p) && statSync(p).isFile() && !relative(raiz, p).startsWith('..'))
}

export type Informe = { tarea: string; probadas: number; detectadas: number; motivo?: string }

// Se trabaja sobre una copia: ni un corte ni una edición tuya a la vez pueden perderse.
function copiar(raiz: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'hlry-mutar-'))
  cpSync(raiz, dir, { recursive: true, filter: p => !/^(\.git|\.hlry|node_modules)$/.test(basename(p)) })
  const modulos = join(raiz, 'node_modules')
  if (existsSync(modulos)) symlinkSync(modulos, join(dir, 'node_modules'), 'junction')
  return dir
}

export function mutar(raiz: string, plan: Plan, solo?: string): Informe[] {
  const estado = cargarEstado(raiz, plan)
  const tareas = plan.goals.flatMap(g => g.tareas).filter(t => (solo ? t.id === solo : estado.tareas[t.id]!.situacion === 'hecha'))
  if (!tareas.length) return []
  const copia = copiar(raiz)
  try {
    return tareas.map(t => {
      const informe: Informe = { tarea: t.id, probadas: 0, detectadas: 0 }
      const archivos = productos(copia, t)
      if (!archivos.length) return { ...informe, motivo: 'no sé qué archivos produjo: añade "archivos" a la tarea' }
      if (!comprobar(copia, t.comprobacion).ok) return { ...informe, motivo: 'la comprobación ya falla sin tocar nada' }
      for (const archivo of archivos.slice(0, 5)) {
        const original = readFileSync(archivo)
        for (const cambiado of mutaciones(original.toString('utf8'), !/\.(md|txt|rst|adoc|fountain)$/i.test(archivo))) {
          writeFileSync(archivo, cambiado)
          informe.probadas++
          if (!comprobar(copia, t.comprobacion).ok) informe.detectadas++
        }
        writeFileSync(archivo, original)
      }
      return informe.probadas ? informe : { ...informe, motivo: 'no encontré nada que cambiar en lo que produjo' }
    })
  } finally {
    rmSync(copia, { recursive: true, force: true })
  }
}
