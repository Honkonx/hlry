import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { aprobar, estaAprobado, huella, rutas } from '../src/core/estado.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

function proyecto() {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-ap-'))
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, '{"plan":1}')
  return raiz
}

test('una aprobación que viene dentro del proyecto no vale', () => {
  const raiz = proyecto()
  writeFileSync(join(rutas(raiz).dir, 'aprobado.sha256'), huella(rutas(raiz).plan) + '\n')
  assert.equal(estaAprobado(raiz), false)
})

test('la aprobación es por carpeta y por contenido del plan', () => {
  const uno = proyecto()
  const otro = proyecto()
  aprobar(uno)
  assert.equal(estaAprobado(uno), true)
  assert.equal(estaAprobado(otro), false)
  writeFileSync(rutas(uno).plan, '{"plan":2}')
  assert.equal(estaAprobado(uno), false)
})
