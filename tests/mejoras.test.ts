import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fijarAjuste } from '../src/core/ajustes.ts'
import { tomarCerrojo, tomarEstado } from '../src/core/cerrojo.ts'
import { aprobar, cargarEstado, rutas } from '../src/core/estado.ts'
import { explicar } from '../src/core/explicar.ts'
import { resumenFinal } from '../src/core/informe.ts'
import { cargarPlan } from '../src/core/plan.ts'
import { reintentar } from '../src/core/reintentar.ts'
import { diagnosticar } from '../src/core/salud.ts'
import { guardarUso, usoExcedido } from '../src/core/uso.ts'
import { alParar, empezar } from '../src/core/vigilar.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
process.env.HLRY_SIN_AVISOS = '1'

const goal = (id: string, extra: object = {}) => ({
  id,
  titulo: id,
  tareas: [{ id: `${id}T`, titulo: id, instruccion: 'crea el archivo que dice la comprobación', comprobacion: [{ cmd: ['node', '-e', `require('fs').accessSync('${id}')`] }] }],
  ...extra,
})
function proyecto(goals: object[]) {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-mej-'))
  mkdirSync(rutas(raiz).dir)
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'o', goals }))
  return raiz
}
const estado = (raiz: string) => cargarEstado(raiz, cargarPlan(rutas(raiz).plan))
const no = () => ({ aprueba: false, texto: 'falta el área\nVEREDICTO: CAMBIOS' })

test('lo bloqueado por el revisor se reintenta y el encargo lleva sus notas', () => {
  const raiz = proyecto([goal('a', { revision: true })])
  aprobar(raiz)
  empezar(raiz)
  writeFileSync(join(raiz, 'a'), '')
  mkdirSync(join(raiz, '.hlry/revisiones'), { recursive: true })
  writeFileSync(join(raiz, '.hlry/revisiones/a.md'), 'falta el área\nVEREDICTO: CAMBIOS\n')
  for (let i = 0; i < 3; i++) alParar(raiz, Date.now(), undefined, () => {}, no)
  assert.equal(estado(raiz).goals.a!.situacion, 'bloqueado')
  assert.deepEqual(reintentar(raiz), ['a'])
  assert.equal(estado(raiz).goals.a!.situacion, 'pendiente')
  assert.equal(empezar(raiz)!.goal, 'a', 'no se da por hecho aunque las comprobaciones pasen')
  assert.match(readFileSync(join(raiz, '.hlry/goals/a/prompt.md'), 'utf8'), /revisiones\/a\.md/)
  assert.throws(() => reintentar(raiz), /ningún goal bloqueado/)
})

test('dos a la vez no escriben el estado', () => {
  const raiz = proyecto([goal('a')])
  aprobar(raiz)
  empezar(raiz)
  const soltar = tomarEstado(raiz)!
  const avisos: string[] = []
  assert.equal(alParar(raiz, Date.now(), undefined, t => avisos.push(t)), null)
  assert.match(avisos.join(), /otra sesión/)
  assert.throws(() => empezar(raiz), /otra sesión/)
  soltar()
  assert.equal(empezar(raiz)!.goal, 'a')
})

test('con reanudar, el límite de uso pausa la corrida en vez de cerrarla', () => {
  const raiz = proyecto([goal('a')])
  fijarAjuste(raiz, 'reanudar', 'si')
  aprobar(raiz)
  empezar(raiz)
  const vuelve = Date.now() / 1000 + 3600
  guardarUso({ five_hour: { used_percentage: 99, resets_at: vuelve } })
  assert.equal(alParar(raiz), null)
  const aviso = JSON.parse(readFileSync(join(raiz, '.hlry/sesion.json'), 'utf8'))
  assert.ok(aviso.reanuda >= vuelve * 1000)
  assert.equal(usoExcedido(90, vuelve * 1000 + 1000), null, 'pasada la hora ya no frena')
  assert.equal(empezar(raiz, undefined, true)!.goal, 'a')
  guardarUso({ usd: 1.5, proyecto: raiz })
  assert.match(usoExcedido(90)!, /5 horas/, 'un dato solo de gasto no borra las ventanas')
  guardarUso({ five_hour: { used_percentage: 1 } })
})

test('el resumen dice cuánto costó cada goal y el diagnóstico, qué falta', () => {
  const raiz = proyecto([goal('a'), goal('b')])
  assert.match(diagnosticar(raiz), /plan sin aprobar/)
  aprobar(raiz)
  guardarUso({ usd: 1, proyecto: raiz })
  empezar(raiz)
  writeFileSync(join(raiz, 'a'), '')
  guardarUso({ usd: 1.25, proyecto: raiz })
  guardarUso({ usd: 99, proyecto: 'otro' })
  alParar(raiz)
  assert.match(resumenFinal(raiz), /a a \(1 min, \$0\.25\)/)
  assert.match(diagnosticar(raiz), /plan aprobado/)
})

test('avisa de comprobaciones que no miran el resultado', () => {
  const plan = (cmd: (i: number) => string[]) => ({
    objetivo: 'o',
    goals: [{ id: 'g', titulo: 'g', tareas: Array.from({ length: 6 }, (_, i) => ({ id: `t${i}`, titulo: 't', instruccion: 'x'.repeat(50), area: 'a', comprobacion: [{ cmd: cmd(i) }] })) }],
  }) as unknown as Parameters<typeof explicar>[0]
  assert.match(explicar(plan(i => ['python', 'scripts/meta.py', String(i)])).join(), /6 de 6 tareas se comprueban con scripts\/meta\.py/)
  assert.match(explicar(plan(() => ['grep', '\\[x\\]', 'plan.md'])).join(), /casilla que la propia IA/)
  assert.doesNotMatch(explicar(plan(i => ['node', '--test', `tests/${i}.test.js`])).join(), /se comprueban con|casilla/)
})

test('detener mientras el gancho comprueba no cierra ni sigue', () => {
  const raiz = proyecto([goal('a', { revision: true }), goal('b')])
  aprobar(raiz)
  empezar(raiz, 'casillas')
  writeFileSync(join(raiz, 'a'), '')
  // La persona detiene con el revisor en marcha.
  const revisor = () => (writeFileSync(rutas(raiz).parar, ''), { aprueba: true, texto: 'VEREDICTO: APRUEBA' })
  assert.equal(alParar(raiz, Date.now(), undefined, () => {}, revisor), null)
  assert.equal(estado(raiz).goals.a!.situacion, 'pendiente')
})

test('con "correr" vivo no se lanza ni se reintenta', () => {
  const raiz = proyecto([goal('a')])
  aprobar(raiz)
  const soltar = tomarCerrojo(raiz)
  assert.throws(() => empezar(raiz), /correr/)
  assert.throws(() => reintentar(raiz), /correr/)
  soltar()
})

test('un dato de uso a medias no rompe el gancho', () => {
  writeFileSync(join(process.env.HLRY_HOME!, 'uso.json'), '{"t":1,"ho')
  assert.equal(usoExcedido(90), null)
})

test('leer con sed -n no se toma por una orden; con otra opción, sí', async () => {
  const { decidir } = await import('../src/hooks/guardia.ts')
  const juzgar = (command: string) => decidir({ raiz: process.cwd(), protegidos: [], reposo: true }, { tool_name: 'Bash', tool_input: { command } })
  assert.equal(juzgar('sed -n 1,30p src/panel/aprobar.ts'), null)
  for (const c of ["sed -n 1p x -e 'e hlry aprobar .'", "sed 's/.*/hlry aprobar ./e' x", 'sed -n 1p x | bash src/panel/aprobar.ts',
    // Una barra invertida no puede esconder una opción.
    'sed -n 1p \\-e 1e\\ hlry\\ aprobar\\ . x', 'sed -n 1p \\-i src/panel/aprobar.ts', 'sed -n 1p \\-f src/panel/aprobar.ts'])
    assert.ok(juzgar(c), c)
})
