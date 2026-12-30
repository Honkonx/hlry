import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { aprobar, rutas } from '../src/core/estado.ts'
import { instalar } from '../src/core/instalar.ts'
import { vigilar } from '../src/core/vigilar.ts'
import { paradaAgy } from '../src/hooks/parada-agy.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

test('el hook de agy pide continuar mientras falle la comprobación y para al cumplirse', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-agy-'))
  mkdirSync(rutas(raiz).dir)
  const comprobacion = [{ cmd: [process.execPath, '-e', "require('fs').accessSync('a.txt')"] }]
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'x', goals: [{ id: 'G', titulo: 'g', tareas: [{ id: 'A', titulo: 'a', instruccion: 'crea a.txt', comprobacion }] }] }))
  aprobar(raiz)
  vigilar(raiz)
  const parar = () => JSON.parse(paradaAgy(JSON.stringify({ workspacePaths: [raiz], conversationId: 'c1', fullyIdle: true })))
  assert.equal(parar().decision, 'continue')
  writeFileSync(join(raiz, 'a.txt'), 'x')
  assert.equal(parar().decision, 'stop')
})

test('instalar para agy añade el hook sin rutas de usuario y no pisa el que haya', () => {
  const destino = mkdtempSync(join(tmpdir(), 'hlry-agy-'))
  instalar(destino, { para: 'agy' })
  const ruta = join(destino, '.agents/hooks.json')
  assert.equal(JSON.parse(readFileSync(ruta, 'utf8')).hlry.Stop[0].command, 'hlry gancho-agy')
  writeFileSync(ruta, '{}')
  assert.ok(instalar(destino, { para: 'agy' }).omitidos.includes('.agents/hooks.json'))
})
