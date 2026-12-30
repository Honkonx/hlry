import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { conLimites, fijarAjuste, modelos, modoGit, verAjustes } from '../src/core/ajustes.ts'
import { apuntar, leerRegistro } from '../src/core/diagnostico.ts'
import { aprobar } from '../src/core/estado.ts'
import { cargarPlan } from '../src/core/plan.ts'
import { alParar, empezar } from '../src/core/vigilar.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

function proyecto() {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-lim-'))
  mkdirSync(join(raiz, '.hlry'))
  writeFileSync(join(raiz, '.hlry/plan.json'), JSON.stringify({ objetivo: 'o', limites: { horasTotales: 5 }, goals: [{ id: 'G1', titulo: 'g', tareas: [{ id: 'T', titulo: 't', instruccion: 'i', comprobacion: [{ cmd: ['node', '-e', 'process.exit(1)'] }] }] }] }))
  return raiz
}

test('las horas, intentos y minutos elegidos mandan sobre el plan y "auto" los quita', () => {
  const raiz = proyecto()
  const limites = () => conLimites(raiz, cargarPlan(join(raiz, '.hlry/plan.json'))).limites
  assert.equal(limites().horasTotales, 5)
  fijarAjuste(raiz, 'horas', '48')
  fijarAjuste(raiz, 'intentos', '5')
  assert.deepEqual([limites().horasTotales, limites().intentos], [48, 5])
  assert.match(verAjustes(raiz), /horas +48 h +· elegido/)
  fijarAjuste(raiz, 'horas', 'auto')
  assert.equal(limites().horasTotales, 5)
  assert.throws(() => fijarAjuste(raiz, 'horas', '0'))
})

test('un /goal no lleva tope de turnos salvo que se ponga, y respeta los ayudantes', () => {
  const raiz = proyecto()
  aprobar(raiz)
  assert.doesNotMatch(empezar(raiz)!.condicion, /turnos/)
  fijarAjuste(raiz, 'turnos', '25')
  fijarAjuste(raiz, 'ayudantes', '0')
  assert.match(empezar(raiz)!.condicion, /Detente tras 25 turnos/)
  assert.match(readFileSync(join(raiz, '.hlry/goals/G1/prompt.md'), 'utf8'), /No delegues/)
})

test('git y modelo sobreviven a rehacer .hlry', () => {
  const raiz = proyecto()
  fijarAjuste(raiz, 'git', 'no')
  fijarAjuste(raiz, 'modelos', 'haiku')
  rmSync(join(raiz, '.hlry'), { recursive: true })
  assert.equal(modoGit(raiz), 'no')
  assert.equal(modelos(raiz).model, 'haiku')
})

test('el registro anota sin claves ni rutas personales, y se puede apagar', () => {
  const raiz = proyecto()
  const falsa = 'ghp_' + 'x'.repeat(30)
  apuntar(raiz, 'falló', `en ${homedir()} con ${falsa} y password=hola123`)
  const texto = leerRegistro(raiz)
  assert.match(texto, /falló \| en ~/)
  assert.ok(!texto.includes(falsa) && !texto.includes('hola123') && !texto.includes(homedir()), texto)
  assert.match(readFileSync(join(raiz, '.hlry/.gitignore'), 'utf8'), /registro\.log/)
  fijarAjuste(raiz, 'registro', 'no')
  apuntar(raiz, 'otra cosa')
  assert.doesNotMatch(leerRegistro(raiz), /otra cosa/)
})

test('al pasar las horas se avisa al panel para que quite el /goal', () => {
  const raiz = proyecto()
  aprobar(raiz)
  empezar(raiz)
  assert.equal(alParar(raiz, Date.now() + 6 * 3_600_000), null)
  const aviso = JSON.parse(readFileSync(join(raiz, '.hlry/sesion.json'), 'utf8'))
  assert.match(aviso.resultado, /tope de horas/)
  assert.equal(aviso.espera, null)
})

test('el registro no escribe a través de un enlace, aunque esté roto', t => {
  const raiz = proyecto()
  const fuera = join(mkdtempSync(join(tmpdir(), 'hlry-fuera-')), 'no-debe-crearse')
  try {
    symlinkSync(fuera, join(raiz, '.hlry/registro.log'), 'file')
  } catch {
    return t.skip('este sistema no deja crear enlaces sin permisos')
  }
  apuntar(raiz, 'paso')
  assert.equal(existsSync(fuera), false)
})
