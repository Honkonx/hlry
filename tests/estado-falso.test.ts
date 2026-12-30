import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { test } from 'node:test'
import { rutas } from '../src/core/estado.ts'
import { correr } from '../src/supervisor/supervisor.ts'
import { proyecto, tarea } from './apoyo.ts'

test('un estado.json escrito a mano no hace que la corrida termine como completada', async () => {
  const raiz = proyecto([tarea('a')], { intentos: 1 })
  writeFileSync(rutas(raiz).estado, JSON.stringify({ actualizado: '', tareas: { a: { situacion: 'hecha', intentos: 1 } }, goals: { G: { situacion: 'cerrado' } } }))
  const fin = await correr({ raiz, adaptador: { nombre: 'simulada', ejecutar: async () => ({ ok: true, texto: '' }) } })
  assert.notEqual(fin, 'completado')
})
