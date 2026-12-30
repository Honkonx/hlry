// Meta: una vista de todos los proyectos que usan hlry en este equipo.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { basename, join } from 'node:path'
import { test } from 'node:test'
import { proyecto, tarea } from './apoyo.ts'

const cli = join(import.meta.dirname, '..', 'src', 'cli', 'hlry.ts')

test('"hlry proyectos" lista cada proyecto aprobado con su avance', () => {
  const uno = proyecto([tarea('A')])
  const dos = proyecto([tarea('B'), tarea('C')])
  const salida = execFileSync(process.execPath, [cli, 'proyectos'], { encoding: 'utf8' }).toLowerCase()
  for (const [raiz, total] of [[uno, 1], [dos, 2]] as const) {
    const linea = salida.split('\n').find(l => l.includes(basename(raiz).toLowerCase()))
    assert.ok(linea, `falta ${raiz}`)
    assert.ok(linea.includes(`0/${total}`), linea)
  }
})
