// "control": la IA puede pedir que se apruebe y se lance, pero el sí es de la persona.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { ajuste, fijarAjuste } from '../src/core/ajustes.ts'
import { estaAprobado, rutas } from '../src/core/estado.ts'
import { guardiaAgy } from '../src/hooks/guardia-agy.ts'
import { ordenAgy } from '../src/hooks/orden-agy.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
process.env.HLRY_SIN_AVISOS = '1'
const CASA = mkdtempSync(join(tmpdir(), 'hlry-gemini-'))

function proyecto() {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-control-'))
  mkdirSync(rutas(raiz).dir)
  const tarea = { id: 'T1', titulo: 'crea a', instruccion: 'crea a', comprobacion: [{ cmd: ['node', '-e', "require('fs').accessSync('a')"] }] }
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'demo', goals: [{ id: 'G1', titulo: 'uno', tareas: [tarea] }] }))
  return raiz
}
const base = (raiz: string, conv: string) => ({ conversationId: conv, rootConversationId: conv, workspacePaths: [raiz] })
const orden = (raiz: string, conv: string, linea: string, extra: object = {}) =>
  JSON.parse(guardiaAgy(JSON.stringify({ ...base(raiz, conv), ...extra, toolCall: { name: 'run_command', args: { CommandLine: linea } } })))

/** El modelo abre ask_question, hlry pone la pregunta, agy anota la respuesta. */
function contestar(raiz: string, conv: string, eleccion: number) {
  const antes = JSON.parse(guardiaAgy(JSON.stringify({ ...base(raiz, conv), stepIdx: 7, toolCall: { name: 'ask_question', args: {} } })))
  if (!antes.overwrite) return { pregunta: '', dicho: '' }
  const [{ question, options }] = antes.overwrite.questions
  const registro = join(CASA, 'brain', conv, '.system_generated/logs')
  mkdirSync(registro, { recursive: true })
  const transcriptPath = join(registro, 't.jsonl')
  writeFileSync(transcriptPath, [
    { step_index: 6, source: 'MODEL', type: 'PLANNER_RESPONSE', tool_calls: [{ name: 'ask_question' }] },
    { step_index: 7, source: 'MODEL', type: 'GENERIC', content: `Created At: x\nA pre-tool hook changed the arguments of this tool call before it ran. Changed: questions.\n\nA1: ${options[eleccion]}` },
  ].map(p => JSON.stringify(p)).join('\n'))
  const r = JSON.parse(ordenAgy(JSON.stringify({ ...base(raiz, conv), invocationNum: 1, transcriptPath }), undefined, () => false, CASA))
  return { pregunta: question as string, dicho: String(r.injectSteps?.[0]?.systemMessage.systemMessage ?? '') }
}

test('apagado: la petición se niega y no queda ninguna ventana preparada', () => {
  const raiz = proyecto()
  fijarAjuste(raiz, 'control', 'no')
  assert.equal(ajuste(raiz, 'control'), 'no')
  assert.match(orden(raiz, 'uno', 'hlry pedir lanzar').reason, /apagado/)
  assert.equal(contestar(raiz, 'uno', 1).pregunta, '')
})

test('encendido: con un no, nada; con un sí, aprueba y entrega el goal', () => {
  const raiz = proyecto()
  fijarAjuste(raiz, 'control', 'si')
  assert.match(orden(raiz, 'dos', 'hlry pedir lanzar').reason, /ask_question/)
  const no = contestar(raiz, 'dos', 0)
  assert.match(no.pregunta, /La IA pide aprobar y lanzar/)
  assert.match(no.pregunta, /accessSync/)
  assert.equal(estaAprobado(raiz), false)
  assert.match(orden(raiz, 'dos', 'hlry pedir lanzar').reason, /ya contestó/)
  ordenAgy(JSON.stringify({ ...base(raiz, 'dos'), invocationNum: 0, lastUserInput: 'ahora sí' }))
  orden(raiz, 'dos', 'hlry pedir lanzar')
  const si = contestar(raiz, 'dos', 1)
  assert.equal(estaAprobado(raiz), true)
  assert.match(si.dicho, /lanzó con hlry el goal G1/)
  assert.doesNotMatch(si.dicho, /no hagas nada más/)
})

test('un subagente no lo pide, y las órdenes normales siguen negadas con el control encendido', () => {
  const raiz = proyecto()
  fijarAjuste(raiz, 'control', 'si')
  assert.match(orden(raiz, 'tres', 'hlry pedir lanzar', { rootConversationId: 'otra' }).reason, /conversación principal/)
  for (const linea of ['hlry aprobar .', 'hlry empezar .', 'hlry config . control no', 'hlry pedir lanzar && hlry aprobar .'])
    assert.equal(orden(raiz, 'tres', linea).decision, 'deny', linea)
  assert.equal(estaAprobado(raiz), false)
})
