// "hlry config": lo elegido manda sobre el plan y se respeta al cerrar un goal.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { ajuste, fijarAjuste, goalAprobado, verAjustes } from '../src/core/ajustes.ts'
import { aprobar } from '../src/core/estado.ts'
import { alParar, empezar } from '../src/core/vigilar.ts'
import { decidir } from '../src/hooks/guardia.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))

function proyecto(extra: Record<string, unknown> = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-config-'))
  mkdirSync(join(raiz, '.hlry'))
  const goal = (id: string) => ({ id, titulo: id, tareas: [{ id: `${id}T`, titulo: id, instruccion: 'i', comprobacion: [{ cmd: ['node', '-e', `process.exit(require('fs').existsSync('${id}') ? 0 : 1)`] }] }] })
  writeFileSync(join(raiz, '.hlry/plan.json'), JSON.stringify({ objetivo: 'o', goals: [goal('G1'), goal('G2')], ...extra }))
  return raiz
}
const sesion = (raiz: string) => JSON.parse(readFileSync(join(raiz, '.hlry/sesion.json'), 'utf8'))
function cerrarPrimero(raiz: string) {
  aprobar(raiz)
  assert.equal(empezar(raiz)!.goal, 'G1')
  writeFileSync(join(raiz, 'G1'), '')
  return alParar(raiz)
}

test('"encadenar parar" elegido manda sobre un plan que encadena seguido', () => {
  const raiz = proyecto({ flujo: { encadenar: 'seguido' } })
  fijarAjuste(raiz, 'encadenar', 'parar')
  assert.equal(cerrarPrimero(raiz), null)
  assert.equal(sesion(raiz).espera, null)
})

test('sesiones nueva y aprobar uno detienen la cadena y dicen qué escribir', () => {
  for (const [clave, valor, frase] of [['sesiones', 'nueva', /sesión nueva/], ['aprobar', 'uno', /hlry aprobar/]] as const) {
    const raiz = proyecto({ flujo: { motor: 'casillas' } })
    fijarAjuste(raiz, clave, valor)
    aprobar(raiz)
    empezar(raiz, 'casillas')
    writeFileSync(join(raiz, 'G1'), '')
    assert.equal(alParar(raiz), null)
    assert.equal(sesion(raiz).espera, 'G2')
    assert.match(sesion(raiz).pide, frase)
  }
})

test('con aprobar uno, el goal siguiente no se lanza hasta aprobarlo', () => {
  const raiz = proyecto()
  fijarAjuste(raiz, 'aprobar', 'uno')
  cerrarPrimero(raiz)
  assert.equal(goalAprobado(raiz, 'G2'), false)
  assert.throws(() => empezar(raiz), /G2 no está aprobado/)
  aprobar(raiz)
  assert.equal(empezar(raiz)!.goal, 'G2')
})

test('los ajustes no viven en el proyecto, se validan y un goal no los cambia', () => {
  const raiz = proyecto()
  fijarAjuste(raiz, 'encadenar', 'parar')
  assert.equal(existsSync(join(raiz, '.hlry/ajustes.json')), false)
  assert.equal(ajuste(raiz, 'encadenar'), 'parar')
  assert.throws(() => fijarAjuste(raiz, 'encadenar', 'nunca'))
  assert.throws(() => fijarAjuste(raiz, 'uso', '200'))
  assert.match(verAjustes(raiz), /encadenar +○ seguido +○ preguntar +● parar/)
  assert.ok(decidir({ raiz, protegidos: [], sesion: true }, { tool_name: 'Bash', tool_input: { command: 'hlry config . encadenar seguido' } }))
  assert.equal(decidir({ raiz, protegidos: [], sesion: true }, { tool_name: 'Bash', tool_input: { command: 'hlry config . --una-vez' } }), null)
})

test('la cola y los permisos desde el panel respetan lo que se vio', () => {
  const raiz = proyecto()
  const otro = join(raiz, 'otro.json')
  writeFileSync(otro, readFileSync(join(raiz, '.hlry/plan.json')))
  const panel = (archivo: string, ...a: string[]) => spawnSync(process.execPath, [resolve(`src/panel/${archivo}.ts`), raiz, ...a], { encoding: 'utf8' })
  const huella = /huella:(\w+)/.exec(panel('cola', 'mirar', 'otro.json').stdout)![1]!
  writeFileSync(otro, readFileSync(otro, 'utf8') + ' ')
  assert.match(panel('cola', 'anadir', 'otro.json', huella).stderr, /cambió/)
  assert.match(panel('cola', 'ver').stdout, /vacía/)
  assert.match(panel('permisos', 'dar').stdout, /concedido/)
  assert.match(panel('permisos', 'quitar').stdout, /quitado/)
  for (const c of ['node src/panel/cola.ts . anadir x', 'node src/panel/permisos.ts . dar', 'cd src/panel && node permisos.ts . dar', 'cd src/panel && node cola.ts . anadir x'])
    assert.ok(decidir({ raiz, protegidos: [], sesion: true, reposo: true }, { tool_name: 'Bash', tool_input: { command: c } }), c)
})

test('ni con opciones en medio se cambian ajustes durante un goal; mirar sí', () => {
  const raiz = proyecto()
  const dice = (command: string) => decidir({ raiz, protegidos: [], sesion: true }, { tool_name: 'Bash', tool_input: { command } })
  for (const c of ['hlry config . --global git subir', 'hlry config --global . git subir', 'hlry config . git --global subir', 'hlry config . git $MODO', 'hlry config . 2>&1 git subir', 'hlry config >|/dev/null . git subir', 'hlry config >&/dev/null . git subir', 'hlry config . &>>x git subir', 'hlry config . >x.log git subir', 'node src/panel/permisos.ts . 2>&1 dar', 'node "a b/permisos.ts" . {dar,x}', 'nodejs src/panel/permisos.ts . dar', 'N=node; $N src/panel/permisos.ts . dar', 'node src/panel/permisos.ts >|/dev/null . dar', 'cat $(node src/panel/permisos.ts . dar)', 'cat <(node src/panel/permisos.ts . dar)', 'ls >(node src/panel/cola.ts . quitar 1)', 'rg --pre node src/panel/permisos.ts . dar', 'node src/cli/hlry.ts config . encadenar seguido'])
    assert.ok(dice(c), c)
  for (const c of ['hlry config .', 'hlry config . --una-vez', 'hlry config', 'cat src/panel/permisos.ts', 'git add src/core/cola.ts tests/quitar.test.ts', 'grep -n dar src/panel/permisos.ts', 'git log -- src/core/cola.ts']) assert.equal(dice(c), null, c)
})

test('con un goal en marcha no se escribe en lo protegido sin usar ">"', () => {
  const raiz = proyecto()
  const dice = (command: string) => decidir({ raiz, protegidos: ['tests/a.test.js'], sesion: true }, { tool_name: 'Bash', tool_input: { command } })
  for (const c of ['sort -o tests/a.test.js x', 'find tests/a.test.js -delete', 'git diff --output=tests/a.test.js', 'sort x --output .hlry/plan.json']) assert.ok(dice(c), c)
  for (const c of ['npx playwright test tests/a.test.js --output=salida', 'sort tests/a.test.js', 'find . -name x -delete']) assert.equal(dice(c), null, c)
})

test('rama nueva trabaja en una rama propia y no toca la actual', () => {
  const raiz = proyecto()
  const git = (...a: string[]) => spawnSync('git', a, { cwd: raiz, encoding: 'utf8' }).stdout.trim()
  git('init', '-q', '-b', 'principal')
  git('-c', 'user.name=p', '-c', 'user.email=p@ejemplo.invalid', 'commit', '-q', '--allow-empty', '-m', 'i')
  fijarAjuste(raiz, 'rama', 'nueva')
  aprobar(raiz)
  empezar(raiz)
  assert.match(git('branch', '--show-current'), /^hlry\/plan-/)
})
