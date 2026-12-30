// Con "control" encendido la IA lo sabe, y tras contestar no reabre el menú.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fijarAjuste } from '../src/core/ajustes.ts'
import { rutas } from '../src/core/estado.ts'
import { textoReglas } from '../src/core/instalar.ts'
import { pedir, recordar } from '../src/hooks/dialogo-agy.ts'
import { ordenAgy } from '../src/hooks/orden-agy.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

const proyecto = () => {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-una-vez-'))
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, '{}')
  return raiz
}

test('el recordatorio solo está con el control encendido, también con kit-agents', () => {
  const raiz = proyecto()
  fijarAjuste(raiz, 'control', 'no', false)
  assert.doesNotMatch(textoReglas(raiz), /Lanzar cuando la persona lo pida/)
  fijarAjuste(raiz, 'control', 'si', false)
  assert.match(textoReglas(raiz), /con las palabras que sea/)
  mkdirSync(join(raiz, '.claude', 'rules'), { recursive: true })
  writeFileSync(join(raiz, '.claude', 'rules', 'autonomia.md'), 'kit-agents')
  assert.match(textoReglas(raiz), /Lanzar cuando la persona lo pida/)
})

test('en agy, contestado el menú no se reabre hasta otro mensaje de la persona', () => {
  const raiz = proyecto()
  fijarAjuste(raiz, 'control', 'si', false)
  const entrada = { conversationId: 'c1', rootConversationId: 'c1', workspacePaths: [raiz] }
  recordar('c1', { contestada: true })
  assert.match(pedir(entrada, raiz, 'lanzar'), /ya contestó/)
  const dicho = ordenAgy(JSON.stringify({ ...entrada, invocationNum: 0, lastUserInput: 'venga, dale' }))
  assert.match(dicho, /con las palabras que sea/)
  assert.match(pedir(entrada, raiz, 'lanzar'), /ask_question/)
})
