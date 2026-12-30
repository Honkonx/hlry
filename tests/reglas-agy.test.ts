// En agy las reglas llegan solo en proyectos con hlry, y una vez por conversación.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { rutas } from '../src/core/estado.ts'
import { ordenAgy } from '../src/hooks/orden-agy.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

const mensaje = (raiz: string, conv: string) => ordenAgy(JSON.stringify({ conversationId: conv, rootConversationId: conv, workspacePaths: [raiz], invocationNum: 0, lastUserInput: 'hola' }))

test('sin hlry no se añade nada; con hlry, una sola vez', () => {
  const ajeno = mkdtempSync(join(tmpdir(), 'hlry-ajeno-'))
  assert.equal(mensaje(ajeno, 'a'), '{}')
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-reglas-'))
  mkdirSync(rutas(raiz).dir)
  assert.match(mensaje(raiz, 'b'), /Cómo trabajar cuando nadie está mirando/)
  assert.equal(mensaje(raiz, 'b'), '{}')
  mkdirSync(join(raiz, '.agents/rules'), { recursive: true })
  writeFileSync(join(raiz, '.agents/rules/no-danar.md'), 'x')
  assert.equal(mensaje(raiz, 'c'), '{}')
})
