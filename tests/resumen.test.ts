import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resumen } from '../src/core/resumen.ts'

test('resume tareas y goals en una línea', () => {
  const estado = {
    actualizado: '',
    tareas: { a: { situacion: 'hecha', intentos: 1 }, b: { situacion: 'bloqueada', intentos: 3 }, c: { situacion: 'pendiente', intentos: 0 } },
    goals: { g1: { situacion: 'cerrado' }, g2: { situacion: 'pendiente' } },
  }
  assert.equal(resumen(estado as any), '1 de 3 tareas hechas, 1 bloqueada(s); 1 de 2 goals cerrados')
  assert.equal(resumen({ actualizado: '', tareas: {}, goals: {} } as any), '0 de 0 tareas hechas, 0 bloqueada(s); 0 de 0 goals cerrados')
})
