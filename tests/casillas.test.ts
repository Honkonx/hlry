// Meta: el plan con casillas refleja el estado real sin marcarlo a mano.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { alParar, vigilar } from '../src/core/vigilar.ts'
import { proyecto, tarea } from './apoyo.ts'

const cli = join(import.meta.dirname, '..', 'src', 'cli', 'hlry.ts')
const fila = (raiz: string, id: string) =>
  readFileSync(join(raiz, 'docs/planes/hlry.md'), 'utf8').split('\n').find(l => l.startsWith(`| ${id} |`))!

test('"hlry casillas" escribe el plan y se actualiza al pasar cada tarea', () => {
  const raiz = proyecto([tarea('A'), tarea('B')], { intentos: 9 })
  execFileSync(process.execPath, [cli, 'casillas', raiz])
  assert.match(readFileSync(join(raiz, 'docs/planes/hlry.md'), 'utf8'), /\| Hecho \| Listo \|/)
  assert.doesNotMatch(fila(raiz, 'A'), /\[x\]/)

  vigilar(raiz)
  writeFileSync(join(raiz, 'A.txt'), 'ok')
  alParar(raiz)
  assert.match(fila(raiz, 'A'), /\[x\]/, 'la tarea que ya pasa se marca aunque el goal siga abierto')
  assert.doesNotMatch(fila(raiz, 'B'), /\[x\]/)
})
