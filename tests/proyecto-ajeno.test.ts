// Lo que traiga un proyecto ajeno no decide por encima de la persona ni saca escrituras fuera.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { dar } from '../src/core/abrir.ts'
import { fijarGit, modoGit } from '../src/core/ajustes.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
const nuevo = () => mkdtempSync(join(tmpdir(), 'hlry-ajeno-'))

test('lo que elegiste para todos manda sobre el ajuste de git que trae el proyecto', () => {
  const raiz = nuevo()
  mkdirSync(join(raiz, '.hlry'))
  writeFileSync(join(raiz, '.hlry/ajustes.json'), JSON.stringify({ git: 'subir' }))
  fijarGit(nuevo(), 'no', true)
  assert.equal(modoGit(raiz), 'no')
})

test('el proyecto no puede conceder nada sobre git, solo quitar', () => {
  process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
  const raiz = nuevo()
  mkdirSync(join(raiz, '.hlry'))
  for (const modo of ['subir', 'commit', 'preguntar']) {
    writeFileSync(join(raiz, '.hlry/ajustes.json'), JSON.stringify({ git: modo }))
    assert.equal(modoGit(raiz), null, modo)
  }
  writeFileSync(join(raiz, '.hlry/ajustes.json'), JSON.stringify({ git: 'no' }))
  assert.equal(modoGit(raiz), 'no')
})

test('el permiso no se escribe ni se quita a través de un .claude que es un enlace', () => {
  const [raiz, fuera] = [nuevo(), nuevo()]
  writeFileSync(join(fuera, 'settings.local.json'), '{}')
  symlinkSync(fuera, join(raiz, '.claude'), 'junction')
  assert.throws(() => dar(raiz), /enlace/)
  assert.equal(readFileSync(join(fuera, 'settings.local.json'), 'utf8'), '{}')
})

test('el informe no se escribe a través de un .hlry que es un enlace', () => {
  const [raiz, fuera] = [nuevo(), nuevo()]
  writeFileSync(join(fuera, 'plan.json'), JSON.stringify({ objetivo: 'x', goals: [{ id: 'G1', titulo: 't', tareas: [{ id: 'T1', titulo: 't', instruccion: 'i', comprobacion: [{ cmd: ['node', 'x.js'] }] }] }] }))
  symlinkSync(fuera, join(raiz, '.hlry'), 'junction')
  const cli = fileURLToPath(new URL('../src/cli/hlry.ts', import.meta.url))
  const { status, stderr } = spawnSync(process.execPath, [cli, 'informe', raiz], { encoding: 'utf8' })
  assert.notEqual(status, 0)
  assert.match(stderr, /enlace/)
  assert.ok(!existsSync(join(fuera, 'informe.md')))
})
