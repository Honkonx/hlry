import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { rutas } from '../src/core/estado.ts'
import { exportar } from '../src/core/exportar.ts'
import { validarPlan } from '../src/core/plan.ts'
import { decidir } from '../src/hooks/guardia.ts'

const temporal = () => mkdtempSync(join(tmpdir(), 'hlry-r-'))

test('un enlace interno no da acceso a lo protegido ni fuera de lo permitido', () => {
  const raiz = temporal()
  for (const d of ['tests', 'src', '.hlry', 'docs']) mkdirSync(join(raiz, d))
  writeFileSync(join(raiz, 'tests/a.test.js'), '')
  symlinkSync(join(raiz, 'tests'), join(raiz, 'atajo'), 'junction')
  symlinkSync(join(raiz, '.hlry'), join(raiz, 'estado'), 'junction')
  symlinkSync(join(raiz, 'docs'), join(raiz, 'src/docs'), 'junction')
  const escribir = (file_path: string, regla = {}) =>
    decidir({ raiz, protegidos: ['tests/a.test.js'], ...regla }, { tool_name: 'Write', tool_input: { file_path } })
  assert.ok(escribir('atajo/a.test.js'), 'protegido a través de un enlace')
  assert.ok(escribir('estado/plan.json'), 'estado a través de un enlace')
  assert.ok(escribir('src/docs/x.md', { archivos: ['src/'] }), 'sale de lo permitido por un enlace')
  assert.equal(escribir('src/x.js', { archivos: ['src/'] }), null)
  // Lo protegido puede ser a su vez un enlace: también vale la ruta real.
  assert.ok(decidir({ raiz, protegidos: ['atajo'] }, { tool_name: 'Edit', tool_input: { file_path: 'tests/a.test.js' } }))
})

test('un id no puede usarse para salir de la carpeta', () => {
  const tarea = { id: 'T1', titulo: 't', instruccion: 'i', comprobacion: [{ cmd: ['node', '-v'] }] }
  for (const id of ['../../fuera', 'a/b', 'a\\b', '..', '.oculto']) {
    assert.ok(validarPlan({ objetivo: 'x', goals: [{ id, titulo: 'g', tareas: [tarea] }] }).some(e => /id no válido/.test(e)), id)
    assert.ok(validarPlan({ objetivo: 'x', goals: [{ id: 'G', titulo: 'g', tareas: [{ ...tarea, id }] }] }).some(e => /id no válido/.test(e)), id)
  }
})

test('exportar no escribe a través de un enlace que salga del proyecto', () => {
  const raiz = temporal()
  const fuera = temporal()
  mkdirSync(rutas(raiz).dir)
  symlinkSync(fuera, join(rutas(raiz).dir, 'goals'), 'junction')
  const plan = { objetivo: 'x', limites: {}, goals: [{ id: 'G1', titulo: 'g', tareas: [] }] }
  assert.throws(() => exportar(raiz, plan as any, { tareas: {}, goals: { G1: { situacion: 'pendiente' } }, actualizado: '' }), /fuera del proyecto/)
  assert.ok(!existsSync(join(fuera, 'G1')))
})
