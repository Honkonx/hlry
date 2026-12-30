import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { delegacion } from '../src/core/exportar.ts'
import { linea } from '../src/core/linea.ts'
import { archivoDeUso } from '../src/core/uso.ts'
import { guardarDeUsage } from '../src/core/uso-agy.ts'
import { ordenAgy } from '../src/hooks/orden-agy.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-casa-'))
const guardado = (nombre: string) => JSON.parse(readFileSync(join(process.env.HLRY_HOME!, nombre), 'utf8'))

test('la cuota de agy va a su archivo y no toca la de Claude', () => {
  delete process.env.HLRY_HERRAMIENTA
  writeFileSync(join(process.env.HLRY_HOME!, 'uso.json'), '{"t":1,"horas5":7}')
  linea(JSON.stringify({ product: 'antigravity', model: { id: 'gemini-neon' }, quota: { 'gemini-5h': { remaining_fraction: 0.75, reset_time: '2030-01-01T00:00:00Z' }, 'gemini-weekly': { remaining_fraction: 0.5 }, '3p-5h': { remaining_fraction: 0 } } }))
  assert.equal(guardado('uso-agy.json').horas5, 25)
  assert.equal(guardado('uso-agy.json').semana, 50)
  assert.equal(guardado('uso-agy.json').reinicia5, Date.parse('2030-01-01T00:00:00Z') / 1000)
  assert.deepEqual(guardado('uso.json'), { t: 1, horas5: 7 })
})

test('la salida de "agy usage" se entiende', () => {
  guardarDeUsage(JSON.stringify({ command: { data: { groups: [{ buckets: [{ id: 'gemini-5h', remaining_fraction: 0.9 }] }] } } }))
  assert.equal(Math.round(guardado('uso-agy.json').horas5), 10)
  assert.match(archivoDeUso(), /uso-agy\.json$/)
  guardarDeUsage('no es json')
})

test('"/goal hlry" lanza con hlry, y solo si lo escribió la persona', () => {
  const casa = mkdtempSync(join(tmpdir(), 'hlry-gemini-'))
  const registro = join(casa, 'brain/c/.system_generated/logs')
  mkdirSync(registro, { recursive: true })
  const pedir = (mensaje: string, source: string) => {
    const transcriptPath = join(registro, 't.jsonl')
    writeFileSync(transcriptPath, JSON.stringify({ type: 'USER_INPUT', source, content: `<USER_REQUEST>\n${mensaje}\n</USER_REQUEST>` }))
    const llamadas: string[][] = []
    const r = ordenAgy(JSON.stringify({ lastUserInput: mensaje, invocationNum: 0, conversationId: 'c', rootConversationId: 'c', transcriptPath, workspacePaths: [casa] }), (_g, args) => (llamadas.push(args), { ok: true, texto: '{"goal":"G1","prompt":"haz T1"}' }), () => false, casa)
    return { r: JSON.parse(r), llamadas }
  }
  const bien = pedir('/goal hlry', 'USER_EXPLICIT')
  assert.equal(bien.llamadas.at(-1)![0], 'empezar')
  assert.match(bien.r.injectSteps[0].systemMessage.systemMessage, /haz T1/)
  assert.equal(pedir('/goal hlry', 'SYSTEM_SDK').llamadas.length, 0, 'lo que inyecta un gancho no vale')
  assert.deepEqual(pedir('/goal arregla el menú', 'USER_EXPLICIT').r, {})
})

test('en agy reparte agy, salvo que la persona fije un tope', () => {
  process.env.HLRY_HERRAMIENTA = 'agy'
  assert.match(delegacion(3), /orquestación de agy/)
  assert.match(delegacion(1), /máximo 1/)
  assert.match(delegacion(0), /No delegues/)
  delete process.env.HLRY_HERRAMIENTA
  assert.match(delegacion(3), /máximo 3/)
})
