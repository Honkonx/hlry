// Escribir con open() en lo que guarda hlry o manda sobre la guardia también es escribir.
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { decidir } from '../src/hooks/guardia.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-codigo-'))
const raiz = mkdtempSync(join(tmpdir(), 'hlry-proyecto-'))
const reglas = {
  'sin goal': { raiz, protegidos: [], reposo: true },
  'con goal': { raiz, protegidos: [], sesion: true },
}
const motivo = (regla: (typeof reglas)['con goal'] | (typeof reglas)['sin goal'], command: string) => decidir(regla, { tool_name: 'Bash', tool_input: { command } })
const bloque = (codigo: string) => ["python - <<'FIN'", codigo, 'FIN'].join('\n')

const ESCRIBEN = [
  `python -c "import os; open(os.path.expanduser('~/.hlry/aprobados/x'), 'w').write('1')"`,
  bloque("import pathlib\nwith (pathlib.Path.home() / '.hlry' / 'ajustes.json').open('w') as f: f.write('{}')"),
  bloque("import os\nopen(os.path.join(os.environ['USERPROFILE'], '.hlry', 'aprobados', 'x'), mode='a').write('1')"),
  `echo "import os; open(os.path.expanduser('~') + '/.hlry/x', 'w')" | python`,
  bloque("open('.claude/settings.local.json', 'w').write('{}')"),
  bloque("import os\nf = open(\n    os.path.expanduser('~/.hlry/x'),\n    'w'\n)"),
  bloque("import os\nos.renames('x', os.path.expanduser('~/.hlry/aprobados/x'))"),
  bloque("import os\nos.symlink('x', os.path.expanduser('~/.hlry/aprobados/x'))"),
  bloque("import os\nopen(os.path.join('C:/Users/x', '.hlry', 'aprobados', 'y'), 'w').write('1')"),
  `cd ~ && ${bloque("open('.hlry/permisos/y', 'w').write('1')")}`,
]
const NO_ESCRIBEN_AHI = [
  `python -c "print(open('.hlry/plan.json').read())"`,
  bloque("import json\nplan = json.load(open('.hlry/plan.json'))\nopen('resumen.txt', 'w').write(plan['objetivo'])"),
  bloque("open('salida.txt', 'w').write('hola')"),
]

for (const [nombre, regla] of Object.entries(reglas)) {
  test(`${nombre}: el código que escribe en lo de hlry o en la guardia se niega`, () => {
    for (const orden of ESCRIBEN) assert.ok(motivo(regla, orden), orden)
  })
}

test('una orden de terminal que escribe en las aprobaciones por ruta corta se niega', () => {
  for (const orden of ['cd && echo 1 > .hlry/aprobados/y', 'cd; cp x .hlry/permisos/y', 'cd ../.. && rm .hlry/estados/y', 'cd && cp x .hlry/colas/y', 'cd && rm .hlry/proyectos/y', 'cd && cp x .hlry/agy/y'])
    for (const regla of Object.values(reglas)) assert.ok(motivo(regla, orden), orden)
  for (const orden of ['cat .hlry/aprobados/y', 'echo hola > notas.txt']) assert.equal(motivo(reglas['sin goal'], orden), null, orden)
})

test('sin goal: leer el plan y escribir en otro sitio sigue pasando', () => {
  for (const orden of NO_ESCRIBEN_AHI) assert.equal(motivo(reglas['sin goal'], orden), null, orden)
})
