import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { lanzar } from '../src/adapters/proceso.ts'
import { rutas } from '../src/core/estado.ts'
import { correr } from '../src/supervisor/supervisor.ts'
import { proyecto, tarea } from './apoyo.ts'

const estado = (raiz: string) => JSON.parse(readFileSync(rutas(raiz).estado, 'utf8'))

test('el tope de horas también corta las esperas por límite de uso', async () => {
  const raiz = proyecto([tarea('a')], { horasTotales: 0.00001 })
  let esperas = 0
  const fin = await correr({
    raiz,
    dormir: async () => {
      esperas++
      await new Promise(r => setTimeout(r, 60))
    },
    adaptador: { nombre: 'simulada', ejecutar: async () => ({ ok: false, texto: '', limite: true }) },
  })
  assert.equal(fin, 'tope_de_tiempo')
  assert.ok(esperas <= 1, `esperas: ${esperas}`)
})

test('si el CLI no arranca, para sin gastar intentos', async () => {
  const sinPrograma = await lanzar('hlry-no-existe', [], { raiz: '.', prompt: '', minutos: 1 }, () => ({ ok: true, texto: '' }))
  assert.equal(sinPrograma.noDisponible, true)
  const raiz = proyecto([tarea('a')])
  const fin = await correr({ raiz, adaptador: { nombre: 'simulada', ejecutar: async () => sinPrograma } })
  assert.equal(fin, 'cli_no_disponible')
  assert.equal(estado(raiz).tareas.a.intentos, 0)
})

test('"hlry reintentar" devuelve a pendiente una tarea bloqueada', () => {
  const raiz = proyecto([tarea('a')])
  writeFileSync(rutas(raiz).estado, JSON.stringify({ actualizado: '', tareas: { a: { situacion: 'bloqueada', intentos: 3 } }, goals: { G: { situacion: 'bloqueado' } } }))
  const r = spawnSync(process.execPath, [resolve('src/cli/hlry.ts'), 'reintentar', raiz, 'a'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual([estado(raiz).tareas.a.situacion, estado(raiz).tareas.a.intentos, estado(raiz).goals.G.situacion], ['pendiente', 0, 'pendiente'])
})

test('dos corridas a la vez en la misma carpeta no se permiten', async () => {
  const raiz = proyecto([tarea('a')], { intentos: 1 })
  let soltar = () => {}
  const espera = new Promise<void>(r => (soltar = r))
  const adaptador = { nombre: 'simulada', ejecutar: async () => (await espera, { ok: true, texto: '' }) }
  const primera = correr({ raiz, adaptador })
  await assert.rejects(correr({ raiz, adaptador }), /ya corre/)
  soltar()
  await primera
})
