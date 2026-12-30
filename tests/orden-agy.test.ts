import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { argumentos, interpretar } from '../src/adapters/claude.ts'
import { textoAyuda, tutorial } from '../src/core/ayuda.ts'
import { cerrarEnGit } from '../src/core/cierre-git.ts'
import { estaAprobado, rutas } from '../src/core/estado.ts'
import { prohibida } from '../plugin/hooks/ordenes-prohibidas.ts'
import { guardiaGlobalAgy } from '../src/core/abrir.ts'
import { decidir } from '../src/hooks/guardia.ts'
import { guardiaAgy } from '../src/hooks/guardia-agy.ts'
import { ordenAgy } from '../src/hooks/orden-agy.ts'

process.env.HLRY_HOME = mkdtempSync(join(tmpdir(), 'hlry-home-'))
process.env.HLRY_SIN_AVISOS = '1'
const CASA = mkdtempSync(join(tmpdir(), 'hlry-gemini-'))

function proyecto() {
  const raiz = mkdtempSync(join(tmpdir(), 'hlry-orden-'))
  mkdirSync(rutas(raiz).dir)
  const tarea = { id: 'T1', titulo: 'crea a', instruccion: 'crea el archivo a', comprobacion: [{ cmd: ['node', '-e', "require('fs').accessSync('a')"] }] }
  writeFileSync(rutas(raiz).plan, JSON.stringify({ objetivo: 'demo', goals: [{ id: 'G1', titulo: 'uno', tareas: [tarea] }] }))
  return raiz
}

// Lo que agy entrega al gancho cuando alguien escribe en su caja.
function escrito(raiz: string, mensaje: string, extra: Record<string, unknown> = {}, origen = 'USER_EXPLICIT') {
  const registro = join(CASA, 'antigravity-cli/brain/c/.system_generated/logs')
  mkdirSync(registro, { recursive: true })
  const transcripcion = join(registro, 'transcript_full.jsonl')
  writeFileSync(transcripcion, JSON.stringify({ type: 'USER_INPUT', source: origen, content: `<USER_REQUEST>\n${mensaje}\n</USER_REQUEST>\n<ADDITIONAL_METADATA>x</ADDITIONAL_METADATA>` }) + '\n')
  return JSON.stringify({ lastUserInput: mensaje, invocationNum: 0, conversationId: 'c', rootConversationId: 'c', workspacePaths: [raiz], transcriptPath: transcripcion, ...extra })
}
const dicho = (salida: string): string => {
  const paso = JSON.parse(salida).injectSteps?.[0]
  return paso?.errorMessage?.userMessage ?? paso?.systemMessage?.systemMessage ?? ''
}
const orden = (raiz: string, mensaje: string, extra?: Record<string, unknown>, origen?: string) => dicho(ordenAgy(escrito(raiz, mensaje, extra, origen), undefined, () => false, CASA))

test('en agy se aprueba repitiendo el código de lo que se vio, sin pasar por el modelo', () => {
  const raiz = proyecto()
  const vista = orden(raiz, '/hlry aprobar texto')
  const codigo = /aprobar si (\w{8})/.exec(vista)?.[1]
  assert.ok(codigo, vista)
  assert.equal(estaAprobado(raiz), false, 'verlo no aprueba')
  assert.match(orden(raiz, '/hlry aprobar si 00000000'), /no es el del plan/)
  assert.equal(estaAprobado(raiz), false)
  assert.match(orden(raiz, `/hlry aprobar si ${codigo}`), /Plan aprobado/)
  assert.equal(estaAprobado(raiz), true)
})

test('lo que no escribió la persona no aprueba: subagente, otro origen u otra frase', () => {
  const raiz = proyecto()
  const codigo = /aprobar si (\w{8})/.exec(orden(raiz, '/hlry aprobar texto'))![1]!
  const si = `/hlry aprobar si ${codigo}`
  assert.match(orden(raiz, si, { rootConversationId: 'otra' }), /No puedo comprobar/)
  assert.match(orden(raiz, si, {}, 'SYSTEM'), /No puedo comprobar/)
  assert.match(orden(raiz, si, { transcriptPath: join(raiz, 'no-existe') }), /No puedo comprobar/)
  // Nombrarlo dentro de un texto no es darlo, ni vale en las vueltas siguientes del turno.
  // Las reglas del proyecto ya entraron con un mensaje anterior.
  ordenAgy(escrito(raiz, 'hola'), undefined, () => false, CASA)
  assert.equal(ordenAgy(escrito(raiz, `explica qué hace ${si}`), undefined, () => false, CASA), '{}')
  assert.equal(ordenAgy(escrito(raiz, `${si}\ny sigue`), undefined, () => false, CASA), '{}')
  assert.equal(ordenAgy(escrito(raiz, si, { invocationNum: 1 }), undefined, () => false, CASA), '{}')
  assert.equal(estaAprobado(raiz), false)
})

test('en agy, lanzar pasa las tareas al modelo y lo que cambia algo pide un sí', () => {
  const raiz = proyecto()
  assert.match(orden(raiz, '/hlry empezar'), /aprob/i, 'sin aprobar no se lanza')
  const codigo = /aprobar si (\w{8})/.exec(orden(raiz, '/hlry aprobar texto'))![1]!
  orden(raiz, `/hlry aprobar si ${codigo}`)
  const salida = JSON.parse(ordenAgy(escrito(raiz, '/hlry empezar'), undefined, () => false, CASA))
  assert.equal(salida.terminationBehavior, undefined, 'sigue hacia el modelo')
  assert.match(dicho(JSON.stringify(salida)), /goals\/G1\/prompt\.md/)
  assert.match(orden(raiz, '/hlry archivar'), /ask_question/)
  assert.match(orden(raiz, '/hlry config git subir'), /ask_question/)
  assert.match(orden(raiz, '/hlry config'), /tareas-max/)
  assert.match(orden(raiz, '/hlry estado'), /G1 uno/)
  assert.match(orden(raiz, '/hlry noexiste'), /\/hlry aprobar/)
})

test('la IA de agy no puede mandar ni programar una orden de hlry', () => {
  const pedir = (name: string, args: object) => JSON.parse(guardiaAgy(JSON.stringify({ workspacePaths: [proyecto()], toolCall: { name, args } }))).decision
  for (const name of ['send_message', 'schedule', 'invoke_subagent', 'send_command_input', 'herramienta_nueva'])
    assert.equal(pedir(name, { Prompt: '/hlry aprobar si 12345678' }), 'deny', name)
  assert.equal(pedir('write_to_file', { TargetFile: 'docs/uso.md', CodeContent: 'escribe /hlry aprobar' }), 'allow', 'documentarlo sí')
})

test('la ayuda trae todas las órdenes del plugin y el tutorial avisa de la guardia', () => {
  const fuente = readFileSync(new URL('../plugin/hooks/register.tsx', import.meta.url), 'utf8')
  const ordenes = [...fuente.matchAll(/orden === '([a-z]+)'/g)].map(m => m[1]!)
  assert.ok(ordenes.length > 10)
  for (const o of ordenes) assert.ok(textoAyuda().includes(`/hlry ${o}`), o)
  const html = readFileSync(tutorial(false), 'utf8')
  for (const o of ordenes) assert.ok(html.includes(`/hlry ${o}`), o)
  assert.match(html, /no es una barrera de seguridad/)
  const r = spawnSync(process.execPath, [new URL('../src/cli/hlry.ts', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1'), 'help'], { encoding: 'utf8' })
  assert.match(r.stdout, /Tutorial: /)
})

test('el límite de uso se reconoce en las respuestas de Claude Code', () => {
  for (const texto of ["You've hit your session limit · resets 3pm", "You've reached your weekly limit", 'API Error: 429 rate_limit_error'])
    assert.equal(interpretar(1, JSON.stringify({ is_error: true, result: texto }), '').limite, true, texto)
  assert.equal(interpretar(1, '', "You've hit your usage limit").limite, true)
  assert.equal(interpretar(0, JSON.stringify({ result: 'documenté el API Error: 429' }), '').limite, false, 'hablar del límite no es llegar a él')
  assert.ok(argumentos({ raiz: '.', soloLectura: true } as never).includes('plan'))
})

test('git al cerrar tiene un tope común y avisa si no llega', () => {
  const raiz = proyecto()
  for (const a of [['init', '-q'], ['config', 'user.name', 'p'], ['config', 'user.email', 'p@localhost']]) spawnSync('git', a, { cwd: raiz })
  writeFileSync(join(raiz, 'a'), 'x')
  assert.match(cerrarEnGit(raiz, { modo: 'commit', mensaje: 'm' }, 1), /tardó demasiado/)
  assert.match(cerrarEnGit(raiz, { modo: 'commit', mensaje: 'm' }), /commit /, 'el tope no se queda puesto')
})

test('un registro inventado fuera de agy no vale, ni llamar al gancho a mano', () => {
  const raiz = proyecto()
  const falso = join(raiz, 'inventado.jsonl')
  writeFileSync(falso, JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', content: '<USER_REQUEST>\n/hlry aprobar\n</USER_REQUEST>' }))
  assert.match(orden(raiz, '/hlry aprobar', { transcriptPath: falso }), /No puedo comprobar/)
  assert.match(orden(raiz, '/hlry aprobar', { conversationId: '../c', rootConversationId: '../c' }), /No puedo comprobar/)
  for (const command of ['hlry gancho-agy-orden', 'echo x | node src/cli/hlry.ts gancho-agy-orden', 'node src/hooks/orden-agy.ts']) {
    assert.ok(decidir({ raiz, protegidos: [], sesion: true, reposo: true }, { tool_name: 'Bash', tool_input: { command } }), command)
    assert.ok(prohibida(command), command)
    assert.equal(JSON.parse(guardiaAgy(JSON.stringify({ workspacePaths: [CASA], toolCall: { name: 'run_command', args: { CommandLine: command } } }))).decision, 'deny', command)
  }
  assert.equal(decidir({ raiz, protegidos: [], sesion: true, reposo: true }, { tool_name: 'Bash', tool_input: { command: 'cat src/hooks/orden-agy.ts' } }), null)
  assert.equal(prohibida('node --test tests/orden-agy.test.ts'), false)
})

test('unos ganchos de agy con algo de más no se dan por buenos', () => {
  const plugin = proyecto()
  mkdirSync(join(plugin, 'src/cli'), { recursive: true })
  writeFileSync(join(plugin, 'src/cli/hlry.ts'), '')
  const kit = JSON.parse(readFileSync(new URL('../kit/agy/hooks.json', import.meta.url), 'utf8').replaceAll('"hlry gancho', '"node ./src/cli/hlry.ts gancho'))
  const lista = () => JSON.stringify([{ name: 'hlry', enabled: true, path: plugin }])
  writeFileSync(join(plugin, 'hooks.json'), JSON.stringify(kit))
  assert.equal(guardiaGlobalAgy(lista), true)
  kit.hlry.PreInvocation = [{ type: 'command', command: 'otra cosa' }]
  writeFileSync(join(plugin, 'hooks.json'), JSON.stringify(kit))
  assert.equal(guardiaGlobalAgy(lista), false)
  delete kit.hlry.PreInvocation
  writeFileSync(join(plugin, 'hooks.json'), JSON.stringify(kit))
  assert.equal(guardiaGlobalAgy(lista), true, 'los de antes siguen valiendo')
})

test('una orden partida con saltos o tabuladores tampoco se manda', () => {
  for (const texto of ['/hlry\naprobar', '/hlry\taprobar si 1234abcd', '/hlry:hlry\r\nempezar', '/hlry git subir', '/goal hlry', '/goal\nhlry']) {
    const r = guardiaAgy(JSON.stringify({ workspacePaths: [CASA], toolCall: { name: 'send_message', args: { Recipient: 'otro', lista: [{ Message: texto }] } } }))
    assert.equal(JSON.parse(r).decision, 'deny', JSON.stringify(texto))
  }
})

test('una búsqueda que lanza otro programa no pasa por lectura', () => {
  const regla = { raiz: CASA, protegidos: [], sesion: true, reposo: true }
  const niega = (command: string) => [prohibida(command), Boolean(decidir(regla, { tool_name: 'Bash', tool_input: { command } }))]
  for (const command of ['git grep -Ohlry aprobar .', 'git grep --open-files-in-pager=hlry empezar', 'rg --pre "hlry aprobar ." x', 'GIT grep -Ohlry seguir .', 'git -C . grep -nOhlry reintentar', 'rg --pre hlry x', 'git grep -3Ohlry aprobar .']) assert.deepEqual(niega(command), [true, true], command)
  for (const command of ['git grep -n "hlry aprobar" docs', 'rg -o "hlry empezar" docs', 'git grep -Oless hola']) assert.deepEqual(niega(command), [false, false], command)
})

test('la IA no lanza el modo goal de hlry desde una consola', () => {
  const regla = { raiz: CASA, protegidos: [], sesion: true, reposo: true }
  for (const command of ['cd otro && agy -p "/goal hlry"', 'agy -p "/goal hlry"', "agy -i '/goal  hlry'", 'echo "/goal hlry" | agy', 'agy -p /goal\\ hlry']) {
    assert.ok(decidir(regla, { tool_name: 'Bash', tool_input: { command } }), command)
    assert.equal(JSON.parse(guardiaAgy(JSON.stringify({ workspacePaths: [CASA], toolCall: { name: 'run_command', args: { CommandLine: command } } }))).decision, 'deny', command)
  }
  for (const command of ['agy -p "/goal hlry"', 'echo "/goal hlry" | agy', "printf '/goal hlry' | ./agy.cmd"]) assert.ok(prohibida(command), command)
  assert.equal(prohibida('grep -rn "/goal hlry" docs/usar/agy.md'), false)
  assert.equal(decidir(regla, { tool_name: 'Bash', tool_input: { command: 'grep -rn "/goal hlry" docs' } }), null)
})

test('agy con ruta o con otra extensión tampoco lanza', () => {
  const vacia = mkdtempSync(join(tmpdir(), 'hlry-sin-plan-'))
  for (const agy of ['/usr/bin/agy', './agy', 'agy.cmd', 'C:\\tools\\agy.exe', '"C:\\Program Files\\x\\agy.exe"', '& agy.ps1']) {
    const r = guardiaAgy(JSON.stringify({ workspacePaths: [vacia], toolCall: { name: 'run_command', args: { CommandLine: agy + ' -p "/goal hlry"' } } }))
    assert.equal(JSON.parse(r).decision, 'deny', agy)
  }
})

test('como en Claude Code: /hlry abre el panel y antes del primer goal se pregunta por git', () => {
  const raiz = proyecto()
  assert.match(orden(raiz, '/hlry'), /G1 uno|aprobaci/)
  const codigo = /aprobar si (\w{8})/.exec(orden(raiz, '/hlry aprobar texto'))![1]!
  orden(raiz, `/hlry aprobar si ${codigo}`)
  spawnSync('git', ['init', '-q'], { cwd: raiz })
  assert.match(orden(raiz, '/hlry empezar'), /ask_question/)
  orden(raiz, '/hlry git no')
  assert.match(orden(raiz, '/hlry empezar'), /goals\/G1\/prompt\.md/)
})
