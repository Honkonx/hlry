// Una propuesta no puede colar código ni opciones que la persona no aprobó.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { forma } from '../src/core/proponer.ts'

const igual = (a: string[], b: string[]) => forma({ cmd: a }) === forma({ cmd: b })

test('solo pueden cambiar los nombres de archivo del proyecto', () => {
  assert.ok(igual(['node', '--test', 'tests/a.test.ts'], ['node', '--test', 'tests/b.test.ts']))
  assert.ok(igual(['node', '-e', "leer('A.txt')"], ['node', '-e', "leer('B.txt')"]))
})

test('no admite otro código, opciones de más ni rutas de fuera', () => {
  const base = ['node', '--test', 'tests/a.test.ts']
  assert.ok(!igual(['node', '-e', "leer('A.txt')"], ['node', '-e', 'borrarTodo()']))
  assert.ok(!igual(base, ['node', '--test', '--import', 'x.js']))
  assert.ok(!igual(base, [...base, 'otro.js']))
  assert.ok(!igual(base, ['node', '--test', '../fuera.test.ts']))
  assert.ok(!igual(base, ['node', '--test', '/abs/fuera.test.ts']))
  assert.ok(!igual(base, ['node', '--test', '--require=x.js']))
  assert.ok(!igual(base, ['otro', '--test', 'tests/a.test.ts']))
})
