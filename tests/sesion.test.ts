// Meta: un goal vigilado pertenece a una sola sesión.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { test } from 'node:test'
import { vigilar } from '../src/core/vigilar.ts'
import { proyecto, tarea } from './apoyo.ts'

const hook = join(import.meta.dirname, '..', 'src', 'hooks', 'parada.ts')
const parar = (cwd: string, session_id: string) =>
  execFileSync(process.execPath, [hook], { input: JSON.stringify({ cwd, session_id }), encoding: 'utf8' })

test('solo la primera sesión que para recibe el goal', () => {
  const raiz = proyecto([tarea('A')], { intentos: 5 })
  vigilar(raiz)
  assert.match(parar(raiz, 'sesion-1'), /"block"/)
  assert.equal(parar(raiz, 'sesion-2').trim(), '')
  assert.match(parar(raiz, 'sesion-1'), /"block"/)
})
