// Al terminar la cadena queda el informe completo sin que nadie lo pida.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { aprobar, rutas } from '../src/core/estado.ts'
import { alParar, vigilar } from '../src/core/vigilar.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
process.env.HLRY_SIN_AVISOS = '1'

test('el informe aparece al cerrar el último goal, con el tiempo de cada uno', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-informe-'))
  mkdirSync(rutas(raiz).dir)
  const tarea = { id: 'T1', titulo: 'crea a', instruccion: 'crea a', comprobacion: [{ cmd: ['node', '-e', "require('fs').accessSync('a')"] }] }
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'demo', goals: [{ id: 'G1', titulo: 'uno', tareas: [tarea] }] }))
  aprobar(raiz)
  const informe = join(rutas(raiz).dir, 'informe.md')
  vigilar(raiz)
  assert.equal(existsSync(informe), false)
  writeFileSync(join(raiz, 'a'), '')
  const dicho: string[] = []
  alParar(raiz, Date.now(), undefined, undefined, undefined, undefined, texto => dicho.push(texto))
  const texto = readFileSync(informe, 'utf8')
  assert.match(texto, /## Comprobado\n- T1 crea a/)
  assert.match(texto, /## Tiempo y gasto\n- G1: 1 tareas \(1 min\)\n- en total \(1 min\)/)
  assert.match(dicho.join('\n'), /Informe completo: \.hlry\/informe\.md/)
})
