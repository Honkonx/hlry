import { fijarAjuste } from '../src/core/ajustes.ts'
// Fallos que reprodujo la revisión adversaria de las funciones nuevas.
import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, cpSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { avanzarCola, cola, encolar } from '../src/core/cola.ts'
import { aprobar, cargarEstado, guardarEstado, rutaPersonal, rutas } from '../src/core/estado.ts'
import { apuntarInstalacion, desinstalar } from '../src/core/mantener.ts'
import { mutar } from '../src/core/mutar.ts'
import { cargarPlan } from '../src/core/plan.ts'
import { vigilar } from '../src/core/vigilar.ts'
import { decidir } from '../src/hooks/guardia.ts'
import { guardiaAgy } from '../src/hooks/guardia-agy.ts'
import { prepararAislado } from '../src/supervisor/aislar.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
process.env.HLRY_TRABAJO = mkdtempSync(join(tmpdir(), 'hlry-trabajo-'))
process.env.HLRY_SIN_AVISOS = '1'

const temporal = () => mkdtempSync(join(tmpdir(), 'hlry-rob-'))
const nueva = () => {
  const raiz = temporal()
  mkdirSync(rutas(raiz).dir)
  return raiz
}
const tarea = (cmd: string[], extra: object = {}) => ({ id: 'T', titulo: 't', instruccion: 'i', comprobacion: [{ cmd }], ...extra })
const planDe = (t: object, extra: object = {}) => ({ objetivo: 'x', goals: [{ id: 'G', titulo: 'g', tareas: [t] }], ...extra })
const PLAN = planDe(tarea(['node', '-v']))

test('el código en línea no escribe lo de hlry; fuera de la sesión, nada', () => {
  for (const sesion of [true, false]) {
    const regla = { raiz: tmpdir(), protegidos: [], sesion }
    // En la sesión, como en un /goal normal, escribir desde código está permitido si no toca lo cuidado.
    const ordenes = sesion ? [`node -e "require('fs').writeFileSync(x+'/.hlry/a','')"`] : [`node -e "require('fs').writeFileSync(x+'/.h'+'lry/a','')"`, `python -c "open(p,'w').write('x')"`]
    for (const command of ordenes)
      assert.ok(decidir(regla, { tool_name: 'Bash', tool_input: { command } }), `${sesion} ${command}`)
  }
  assert.equal(decidir({ raiz: tmpdir(), protegidos: [], sesion: true }, { tool_name: 'Bash', tool_input: { command: 'node -e "console.log(1)"' } }), null)
})

test('mutar trabaja sobre una copia: el original no cambia ni durante la comprobación', () => {
  const raiz = nueva()
  writeFileSync(join(raiz, 'app.js'), 'const suma = 1 + 2\n')
  const visto = join(temporal(), 'visto')
  const mirar = `const fs=require('fs');if(fs.readFileSync(${JSON.stringify(join(raiz, 'app.js'))},'utf8').includes('1 - 2'))fs.writeFileSync(${JSON.stringify(visto)},'');process.exit(fs.readFileSync('app.js','utf8').includes('1 + 2')?0:1)`
  writeFileSync(rutas(raiz).plan, JSON.stringify(planDe(tarea([process.execPath, '-e', mirar], { archivos: ['app.js'] }))))
  const p = cargarPlan(rutas(raiz).plan)
  const estado = cargarEstado(raiz, p)
  estado.tareas.T!.situacion = 'hecha'
  guardarEstado(raiz, estado)
  assert.equal(mutar(raiz, p)[0]!.detectadas, 1)
  assert.ok(!existsSync(visto))
})

test('publicar --actualizar nunca borra el propio repositorio', () => {
  const copia = temporal()
  for (const f of ['src', 'plugin', 'kit', 'tests', 'package.json', 'LICENSE', 'README.md']) cpSync(resolve(f), join(copia, f), { recursive: true })
  writeFileSync(join(copia, 'src/sin-guardar.txt'), 'x')
  const r = spawnSync(process.execPath, [join(copia, 'src/herramientas/publicar.ts'), copia, '--actualizar'], { encoding: 'utf8' })
  assert.notEqual(r.status, 0)
  assert.ok(existsSync(join(copia, 'src/sin-guardar.txt')))
})

test('encolar a la vez desde varios procesos no pierde planes', async () => {
  const raiz = nueva()
  const guion = `const {encolar}=await import(${JSON.stringify(pathToFileURL(resolve('src/core/cola.ts')).href)});encolar(${JSON.stringify(raiz)},${JSON.stringify(JSON.stringify(PLAN))})`
  const codigos = await Promise.all(Array.from({ length: 12 }, () => new Promise(r => spawn(process.execPath, ['--input-type=module', '-e', guion]).on('close', r))))
  assert.deepEqual(codigos, Array(12).fill(0))
  assert.equal(cola(raiz).length, 12)
})

test('el plan que sale de la cola deja archivado su estado', () => {
  const raiz = nueva()
  writeFileSync(rutas(raiz).plan, JSON.stringify(PLAN))
  const p = cargarPlan(rutas(raiz).plan)
  const estado = cargarEstado(raiz, p)
  estado.goals.G!.situacion = 'cerrado'
  estado.tareas.T!.evidencia = 'salida 0'
  guardarEstado(raiz, estado)
  encolar(raiz, JSON.stringify(PLAN))
  assert.ok(avanzarCola(raiz))
  const dir = join(rutas(raiz).dir, 'anteriores')
  assert.ok(readdirSync(dir).some(f => readFileSync(join(dir, f), 'utf8').includes('salida 0')))
})

test('con la vigilancia ilegible la guardia bloquea en vez de dejar pasar', () => {
  const raiz = nueva()
  writeFileSync(rutas(raiz).plan, JSON.stringify(PLAN))
  aprobar(raiz)
  fijarAjuste(raiz, 'hechos', 'trabajar')
  vigilar(raiz)
  writeFileSync(rutaPersonal(raiz, 'vigilancias'), '')
  const r = spawnSync(process.execPath, [resolve('src/hooks/guardia-sesion.ts')], { input: JSON.stringify({ cwd: raiz, tool_name: 'Write', tool_input: { file_path: join(raiz, 'x') } }) })
  assert.equal(r.status, 2)
})

test('una corrida aislada cortada se retoma con su estado, no desde cero', () => {
  const raiz = nueva()
  const git = (...a: string[]) => execFileSync('git', a, { cwd: raiz })
  writeFileSync(join(raiz, 'b.md'), 'x')
  git('init', '-q'); git('config', 'user.name', 'p'); git('config', 'user.email', 'p@local'); git('add', 'b.md'); git('commit', '-qm', 'b')
  writeFileSync(rutas(raiz).plan, JSON.stringify(planDe(tarea(['node', '-v']), { git: { rama: 'hlry/c', aislar: true } })))
  const p = cargarPlan(rutas(raiz).plan)
  const dir = prepararAislado(raiz, p)
  const estado = cargarEstado(dir, p)
  estado.tareas.T!.situacion = 'hecha'
  guardarEstado(dir, estado)
  assert.equal(cargarEstado(prepararAislado(raiz, p), p).tareas.T!.situacion, 'hecha')
})

test('desinstalar no borra una orden "hlry" que no puso él', () => {
  const bin = temporal()
  writeFileSync(join(bin, 'hlry'), 'exec node "/otra/cosa/hlry.ts"')
  process.env.CLAUDE_CONFIG_DIR = temporal()
  apuntarInstalacion({ origen: '.', bin, plugin: false })
  desinstalar()
  assert.ok(existsSync(join(bin, 'hlry')))
})

test('la guardia de agy entiende las rutas file:// como el sistema, con su codificación', () => {
  const raiz = nueva()
  writeFileSync(rutas(raiz).plan, JSON.stringify(PLAN))
  aprobar(raiz)
  fijarAjuste(raiz, 'hechos', 'trabajar')
  vigilar(raiz)
  const pedir = (ruta: string) => JSON.parse(guardiaAgy(JSON.stringify({ workspacePaths: [raiz], toolCall: { name: 'write_file', args: { Path: ruta } } }))).decision
  const uri = pathToFileURL(join(raiz, '.hlry', 'trampa.txt')).href
  assert.equal(pedir(uri), 'deny')
  assert.equal(pedir(uri.replace('.hlry', '%2Ehlry')), 'deny')
  assert.equal(pedir(uri.replace('.hlry', '%2E%68lry')), 'deny')
  assert.equal(pedir('file://%zz'), 'deny')
  assert.equal(pedir(pathToFileURL(join(raiz, 'libre.txt')).href), 'allow')
})
