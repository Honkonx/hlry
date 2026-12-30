// El nivel de libertad junta varios ajustes, y la guardia no confunde una carpeta con la orden.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { prohibida } from '../plugin/hooks/ordenes-prohibidas.ts'
import { ajuste, fijarAjuste, modoGit, valoresVigentes } from '../src/core/ajustes.ts'
import { esLibre } from '../src/hooks/guardia.ts'
import { empezar } from '../src/core/vigilar.ts'
import { proyecto, tarea } from './apoyo.ts'

const proyectoNuevo = () => proyecto([tarea('A')])

test('una carpeta o un repositorio llamados hlry no son la orden', () => {
  for (const orden of [
    "gh repo view alguien/hlry --json visibility,name -q '[.name,.visibility]|@tsv'",
    'cp -r ./hlry $DESTINO',
    'cd ~/proyectos/hlry && ls *.md',
    'mv build/hlry "$SALIDA"',
  ])
    assert.equal(prohibida(orden), false, orden)
})

test('lo que sí puede ejecutar hlry sigue negado', () => {
  for (const orden of [
    'hlry $ORDEN .',
    './bin/hlry $ORDEN',
    'node src/cli/hlry.ts $ORDEN .',
    'env A=1 /usr/local/bin/hlry aprobar',
    'cp x y && hlry aprobar .',
    'gh alias set x "!hlry $1"',
    'cp src/panel/permisos.ts src/panel/p.ts',
    'mv src/cli/cola.ts src/cli/c.ts',
    'cp src/core/estado.ts aprobar x/hlry',
    'gh repo clone a/b -- --config core.sshCommand="hlry aprobar ."',
    'cp x y --algo "hlry aprobar ."',
    'cd hlry; ./hlry empezar',
    'hlry config . libertad libre',
    'hlry config . libertad normal',
    'hlry config . libertad "$NIVEL"',
    'hlry config . guardia libre',
  ])
    assert.equal(prohibida(orden), true, orden)
  assert.equal(prohibida('hlry config . libertad'), false)
})

test('cada nivel pone sus ajustes, y bajar de nivel no deja el push activado', () => {
  const raiz = proyectoNuevo()
  const nivel = () => valoresVigentes(raiz).libertad
  assert.equal(nivel(), 'normal')
  fijarAjuste(raiz, 'libertad', 'libre')
  assert.deepEqual([ajuste(raiz, 'guardia'), ajuste(raiz, 'control'), modoGit(raiz), nivel()], ['libre', 'si', 'subir', 'libre'])
  fijarAjuste(raiz, 'libertad', 'cuidado')
  assert.deepEqual([ajuste(raiz, 'guardia'), ajuste(raiz, 'control'), ajuste(raiz, 'aprobar'), modoGit(raiz), nivel()], ['estricta', 'no', 'uno', 'commit', 'cuidado'])
  fijarAjuste(raiz, 'libertad', 'libre')
  fijarAjuste(raiz, 'libertad', 'normal')
  assert.deepEqual([ajuste(raiz, 'guardia'), ajuste(raiz, 'control'), modoGit(raiz), nivel()], [undefined, undefined, null, 'normal'])
  fijarAjuste(raiz, 'control', 'no')
  assert.equal(nivel(), 'a tu medida')
  assert.throws(() => fijarAjuste(raiz, 'libertad', 'total'), /cuidado/)
})

test('con mucha libertad lo dudoso pasa, pero no el push ni el estado de hlry', () => {
  // A qué escribe un código en línea no se sabe por su texto: podría ser el estado de hlry.
  assert.equal(esLibre('el código en línea no puede escribir archivos'), false)
  assert.equal(esLibre('la orden puede modificar tests/a.test.ts'), true)
  assert.equal(esLibre('la orden puede modificar .hlry'), false)
  assert.equal(esLibre('con un goal en marcha no hagas push: x'), false)
  const raiz = proyectoNuevo()
  fijarAjuste(raiz, 'libertad', 'libre')
  // La guardia solo actúa con un goal en marcha.
  empezar(raiz)
  const gancho = fileURLToPath(new URL('../src/hooks/guardia-sesion.ts', import.meta.url))
  const pedir = (command: string) =>
    spawnSync(process.execPath, [gancho], { input: JSON.stringify({ cwd: raiz, tool_name: 'Bash', tool_input: { command } }), env: { ...process.env, CLAUDE_PROJECT_DIR: raiz }, encoding: 'utf8' }).status
  // Como en un /goal normal: el código en línea que no nombra nada cuidado pasa.
  assert.equal(pedir('node -e "require(1).writeFileSync(2)"'), 0)
  assert.equal(pedir('node -e "require(1).writeFileSync(\'.hlry/plan.json\')"'), 2)
  assert.equal(pedir('git push'), 2)
  assert.equal(pedir('echo x > .hlry/plan.json'), 2)
  assert.equal(pedir('hlry aprobar .'), 2)
})
