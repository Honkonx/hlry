import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fijarGit, modoGit } from '../src/core/ajustes.ts'
import { rutaPersonal } from '../src/core/estado.ts'
import { aprobar } from '../src/core/estado.ts'
import { empezar } from '../src/core/vigilar.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-casa-'))

test('con "preguntar" vale lo contestado al lanzar, y sin respuesta git no se toca', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-git-'))
  execFileSync('git', ['init', '-q'], { cwd: raiz })
  mkdirSync(join(raiz, '.hlry'))
  writeFileSync(join(raiz, '.hlry/plan.json'), JSON.stringify({ objetivo: 'o', goals: [{ id: 'G1', titulo: 't', tareas: [{ id: 'T1', titulo: 't', instruccion: 'i', area: 'a', comprobacion: [{ cmd: ['node', '-e', 'process.exit(1)'] }] }] }] }))
  fijarGit(raiz, 'preguntar')
  assert.equal(modoGit(raiz), 'preguntar')
  aprobar(raiz)
  const guardado = () => JSON.parse(readFileSync(rutaPersonal(raiz, 'vigilancias'), 'utf8')).git
  empezar(raiz, undefined, false, 'commit')
  assert.equal(guardado(), 'commit')
  empezar(raiz)
  assert.equal(guardado(), undefined)
})
