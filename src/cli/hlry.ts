#!/usr/bin/env node
import '../core/entorno.ts'
import { existsSync, lstatSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'
import { agy } from '../adapters/agy.ts'
import { claude } from '../adapters/claude.ts'
import { codex } from '../adapters/codex.ts'
import { comprobar } from '../core/comprobar.ts'
import { dichoNuevos, proponer } from '../core/proponer.ts'
import { corregir, correcciones } from '../core/correcciones.ts'
import { escribirCasillas } from '../core/casillas.ts'
import { abrir, dar, darAgy, quitarPermiso, retirarSiPregunta, tienePermiso } from '../core/abrir.ts'
import { ajuste, anotarKit, fijarGit, fijarModelos, modelos, modoGit, MODELOS } from '../core/ajustes.ts'
import { MODOS_GIT } from '../core/cierre-git.ts'
import { esRepo } from '../core/git.ts'
import { buscarSecretos } from '../core/secretos.ts'
import { aprobar, cargarEstado, enEspera, estaAprobado, huella, rutas } from '../core/estado.ts'
import { comandoGoal, exportar } from '../core/exportar.ts'
import { instalar, textoReglas } from '../core/instalar.ts'
import { validarMapa } from '../core/mapa.ts'
import { cargarPlan, validarPlan, type Plan } from '../core/plan.ts'
import { plano } from '../core/plano.ts'
import { avisarSistema } from '../core/avisos.ts'
import { cola, encolar, quitar as quitar_, subir } from '../core/cola.ts'
import { evaluarPedido, guia, tipos } from '../core/definir.ts'
import { explicar } from '../core/explicar.ts'
import { importar } from '../core/importar.ts'
import { actualizar, desinstalar } from '../core/mantener.ts'
import { mutar } from '../core/mutar.ts'
import { revisarTexto } from '../core/texto.ts'
import { archivar } from '../core/archivar.ts'
import { apuntar, leerRegistro } from '../core/diagnostico.ts'
import { avisoDeTamano, fueraDeTamano } from '../core/tamano.ts'
import { consecuencia, fijarAjuste, rige, tamanoGoal, valoresVigentes, verAjustes } from '../core/ajustes.ts'
import { guardiaAgy } from '../hooks/guardia-agy.ts'
import { ordenAgy } from '../hooks/orden-agy.ts'
import { textoAyuda, tutorial } from '../core/ayuda.ts'
import { adoptar, planificar } from '../core/planificar.ts'
import { textoAprobacion } from '../core/dialogo.ts'
import { verdes } from '../core/verdes.ts'
import { esAgy, refrescarCuota } from '../core/uso-agy.ts'
import { empezar, vigilar } from '../core/vigilar.ts'
import { instalarLite } from '../core/lite.ts'
import { informe, resumenFinal } from '../core/informe.ts'
import { linea } from '../core/linea.ts'
import { paradaAgy } from '../hooks/parada-agy.ts'
import { listarProyectos } from '../core/proyectos.ts'
import { resumen } from '../core/resumen.ts'
import { reintentar } from '../core/reintentar.ts'
import { diagnosticar } from '../core/salud.ts'
import { correr } from '../supervisor/supervisor.ts'
import { limpiar, sobras } from '../core/limpiar.ts'
import { ordenBiblioteca } from './biblioteca.ts'
import { menuAjustes } from './menu.ts'
import { panelGrande } from './panel-vivo.ts'
import { AYUDA } from './uso.ts'

const ADAPTADORES = { claude, agy, codex }

const args = process.argv.slice(2)
const opcion = (nombre: string) => {
  const i = args.indexOf(nombre)
  return i >= 0 ? args.splice(i, 2)[1] : undefined
}
const bandera = (nombre: string) => {
  const i = args.indexOf(nombre)
  return i >= 0 ? args.splice(i, 1).length > 0 : false
}
const modelo = opcion('--modelo')
const nombreAdaptador = (opcion('--adaptador') ?? 'claude') as keyof typeof ADAPTADORES
const idea = opcion('--idea')
const para = (opcion('--para') ?? 'claude') as 'claude' | 'agy' | 'codex'
const conPiezas = bandera('--con-piezas')
const lite = bandera('--lite')
const quitar = bandera('--quitar')
const admitirVerdes = bandera('--admitir-verdes')
const tipoPedido = opcion('--tipo')
const sinPreguntas = bandera('--sin-preguntas')
const todo = bandera('--todo')
const motor = opcion('--motor')
const gitDado = opcion('--git')
const unaVez = bandera('--una-vez')
const deAgy = bandera('--agy')
const durante = opcion('--durante')
const jalar = bandera('--jalar')
const conAgy = bandera('--agy')
const paraTodo = bandera('--global')
const enJson = bandera('--json')
const explicarPlan = bandera('--explicar')
const sigue = bandera('--sigue')
const abrirAyuda = bandera('--abrir')
const repetida = (nombre: string) => {
  const valores: string[] = []
  for (let v = opcion(nombre); v !== undefined; v = opcion(nombre)) valores.push(v)
  return valores
}
const numero = (nombre: string) => {
  const v = opcion(nombre)
  if (v !== undefined && !/^\d+$/.test(v)) throw new Error(`${nombre} pide un número`)
  return v === undefined ? undefined : Number(v)
}
const exigencias = {
  minPalabras: numero('--min-palabras'),
  maxPalabras: numero('--max-palabras'),
  contiene: repetida('--contiene'),
  noContiene: repetida('--no-contiene'),
  secciones: repetida('--seccion'),
}
const [orden, carpeta = '.', extra, cuarto] = args
if (/^gancho-agy/.test(orden ?? '') || (deAgy && orden === 'tablero')) esAgy()
const raiz = resolve(carpeta)
const r = rutas(raiz)

/** Evalúa el pedido y, si falta algo, lo pregunta. Devuelve el contexto para planificar. */
async function definir(): Promise<string | null> {
  const ev = await evaluarPedido(raiz, idea!, adaptador())
  const tipo = tipoPedido ?? ev.tipo
  console.log(`tipo de proyecto: ${tipos()[tipo]?.nombre ?? tipo}`)
  if (ev.suficiente || sinPreguntas) return guia(tipo)
  if (!process.stdin.isTTY) {
    console.log(`antes de planificar falta saber:\n${ev.preguntas.map((p, i) => `${i + 1}. ${p.texto}${p.opciones.length ? ` [${p.opciones.join(' / ')}]` : ''}`).join('\n')}`)
    console.log('añádelo a --idea y repite (o usa --sin-preguntas para que la IA suponga)')
    return null
  }
  const pregunta = createInterface({ input: process.stdin, output: process.stdout })
  const respuestas: string[] = []
  for (const p of ev.preguntas) {
    const opciones = p.opciones.map((o, i) => `  ${i + 1}) ${o}`).join('\n')
    const r = (await pregunta.question(`${p.texto}\n${opciones}${opciones ? '\n' : ''}> `)).trim()
    respuestas.push(`- ${p.texto} → ${p.opciones[Number(r) - 1] ?? (r || 'lo que veas mejor; anótalo como suposición')}`)
  }
  pregunta.close()
  return `${guia(tipo)}\n\nRespuestas del usuario:\n${respuestas.join('\n')}`
}

const adaptador = () => {
  const crear = ADAPTADORES[nombreAdaptador]
  if (!crear) throw new Error(`adaptador desconocido: ${nombreAdaptador}`)
  return crear({ modelo })
}

function mostrarOrdenes(plan: Plan): void {
  if (plan.supuestos?.length) {
    console.log('Supuesto por la IA (no lo dijiste):')
    for (const s of plan.supuestos) console.log(`  - ${plano(s)}`)
  }
  console.log('Órdenes que este plan ejecutará en tu equipo:')
  for (const g of plan.goals)
    for (const c of [...g.tareas.flatMap(t => t.comprobacion), ...(g.comprobacion ?? [])]) console.log(`  ${plano(c.cmd.join(' '))}`)
  for (const p of plan.permitidos ?? []) console.log(`  la IA podrá ejecutar: ${plano(p)}`)
  if (dichoNuevos(raiz, plan)) console.log(`  ${dichoNuevos(raiz, plan)}`)
}

function comprobarTamano(plan: Plan): void {
  const medidas = tamanoGoal(raiz)
  const fuera = fueraDeTamano(plan, medidas)
  if (medidas.exigir && fuera.length) throw new Error(avisoDeTamano(fuera))
}

// Decisión de una persona: exige terminal y confirmación escrita.
async function confirmar(orden: string, texto: string): Promise<void> {
  if (!process.stdin.isTTY) throw new Error(`${orden} lo ejecuta una persona en una terminal`)
  const pregunta = createInterface({ input: process.stdin, output: process.stdout })
  const respuesta = await pregunta.question(texto)
  pregunta.close()
  if (!/^s[ií]$/i.test(respuesta.trim())) throw new Error('no aprobado')
}

try {
  // "texto" va aparte: su primer argumento es un archivo, no la carpeta del proyecto.
  if (orden === 'texto') {
    const fallos = revisarTexto(resolve(carpeta), exigencias)
    console.log(fallos.length ? fallos.join('\n') : 'cumple')
    process.exitCode = fallos.length ? 1 : 0
  } else if (orden === 'abrir' || (!orden && process.stdin.isTTY)) {
    // Conceder permisos es decisión de una persona: exige terminal.
    if (!process.stdin.isTTY) throw new Error('"hlry abrir" lo ejecuta una persona en una terminal')
    const pregunta = createInterface({ input: process.stdin, output: process.stdout })
    const programa = conAgy ? 'agy' : 'claude'
    const argumentos = await abrir(raiz, t => pregunta.question(t), l => console.log(l), programa)
    pregunta.close()
    if (argumentos) process.exitCode = spawnSync(programa, argumentos, { cwd: raiz, stdio: 'inherit' }).status ?? 1
  } else if (orden === 'proyectos') {
    const lineas = listarProyectos()
    console.log(lineas.length ? lineas.join('\n') : 'ningún proyecto registrado')
  } else if (orden === 'permisos') {
    if (quitar) console.log(quitarPermiso(raiz) ? 'permiso quitado' : 'no había permiso guardado')
    else console.log(tienePermiso(raiz) ? 'permiso concedido para este proyecto' : 'sin permiso guardado')
  } else if (orden === 'version' || orden === '--version') {
    console.log(JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version)
  } else if (orden === 'biblioteca') {
    await ordenBiblioteca(raiz, { json: enJson, respuestas: opcion('--respuestas'), instalar: args.includes('--instalar'), para: deAgy ? 'agy' : 'claude' })
  } else if (orden === 'kit') {
    console.log(anotarKit(raiz))
  } else if (orden === 'reglas') {
    console.log(textoReglas(raiz))
  } else if (orden === 'modelos') {
    if (extra) fijarModelos(raiz, extra, paraTodo)
    const m = modelos(raiz)
    if (enJson) console.log(JSON.stringify(m))
    else if (m.fuente === 'no-tocar') console.log('subagentes: hlry no toca su modelo (lo decide tu herramienta)')
    else if (m.model) console.log(`subagentes: ${m.model}${m.effort ? ` en ${m.effort}` : ''} (${m.fuente === 'defecto' ? 'lo pone hlry' : `definido por ${m.fuente}`})`)
    else console.log(['subagentes: hlry no cambia su modelo porque usas kit-agents. Para fijar uno:', ...Object.entries(MODELOS).map(([k, v]) => `  ${k} (${v.effort}): ${v.para}`)].join('\n'))
  } else if (orden === 'git') {
    if (extra) fijarGit(raiz, extra, paraTodo)
    const modo = modoGit(raiz)
    if (enJson) console.log(JSON.stringify({ modo, repo: esRepo(raiz) }))
    else if (modo) console.log(`git al cerrar un goal: ${modo} (${MODOS_GIT[modo]})`)
    else console.log(['sin elegir (hlry no toca git); elige uno con "hlry git . <modo>":', ...Object.entries(MODOS_GIT).map(([k, v]) => `  ${k}: ${v}`)].join('\n'))
  } else if (orden === 'config') {
    if (enJson) console.log(JSON.stringify(valoresVigentes(raiz)))
    else if (extra && cuarto) {
      const aviso = consecuencia(extra, cuarto)
      // "--explicar" solo dice qué cambiaría; lo usa el diálogo de /hlry config.
      if (explicarPlan) console.log(aviso)
      else {
        fijarAjuste(raiz, extra, cuarto, paraTodo)
        retirarSiPregunta(raiz, extra)
        console.log(`${extra} = ${cuarto}${aviso ? `\nOjo: ${aviso}` : ''}`)
      }
    } else if (extra) throw new Error(`falta el valor: hlry config <carpeta> ${extra} <valor>`)
    else if (unaVez || !process.stdin.isTTY) console.log(verAjustes(raiz, Boolean(process.stdout.isTTY)))
    else await menuAjustes(raiz, paraTodo)
  } else if (orden === 'archivar') {
    await confirmar('"hlry archivar"', 'Se guarda el plan con su estado y el proyecto queda sin plan. Escribe "si": ')
    console.log(`plan guardado en ${archivar(raiz)}`)
  } else if (orden === 'diagnostico') {
    console.log(diagnosticar(raiz))
  } else if (orden === 'registro') {
    console.log(leerRegistro(raiz))
  } else if (orden === 'resumen') {
    console.log(resumenFinal(raiz))
  } else if (orden === 'secretos') {
    const hallazgos = buscarSecretos(raiz, todo)
    for (const h of hallazgos) console.log(`${h.archivo}${h.linea ? `:${h.linea}` : ''}: ${h.tipo}`)
    console.log(hallazgos.length ? `${hallazgos.length} hallazgo(s); no se sube hasta revisarlos` : 'sin hallazgos')
    process.exitCode = hallazgos.length ? 1 : 0
  } else if (['ayuda', 'help', '--help'].includes(orden!)) {
    const ruta = tutorial(abrirAyuda || Boolean(process.stdout.isTTY))
    console.log(`${textoAyuda()}\n\nTutorial: ${ruta}`)
  } else if (orden === 'gancho-agy-orden') {
    console.log(ordenAgy(readFileSync(0, 'utf8')))
  } else if (orden === 'gancho-agy') {
    console.log(paradaAgy(readFileSync(0, 'utf8')))
  } else if (orden === 'linea') {
    const texto = linea(readFileSync(0, 'utf8'))
    if (texto) console.log(texto)
  } else if (orden === 'informe') {
    const destino = join(r.dir, 'informe.md')
    // Ni la carpeta ni el archivo pueden ser un enlace que saque la escritura del proyecto.
    if (lstatSync(r.dir).isSymbolicLink()) throw new Error('.hlry es un enlace: no se escribe a través de él')
    const texto = informe(raiz)
    rmSync(destino, { force: true })
    writeFileSync(destino, texto, { flag: 'wx' })
    console.log(destino)
  } else if (orden === 'instalar' && lite) {
    const { carpeta, barra } = instalarLite(raiz)
    console.log(`versión lite en ${carpeta}`)
    console.log(barra ? 'añadida la línea de estado a .claude/settings.json' : 'ya había una statusLine; no se toca')
  } else if (orden === 'instalar') {
    const { copiados, omitidos } = instalar(raiz, { conPiezas, para })
    console.log(`copiados ${copiados.length}; sin tocar ${omitidos.length}`)
    for (const f of omitidos) console.log(`  ya existía: ${f}`)
  } else if (orden === 'definir') {
    if (!idea) throw new Error('falta --idea "..."')
    const contexto = await definir()
    if (contexto === null) process.exitCode = 3
    else console.log(contexto)
  } else if (orden === 'importar') {
    if (!extra) throw new Error('falta el archivo: hlry importar <carpeta> <plan.md>')
    const { goals, tareas, sinComprobacion } = importar(raiz, resolve(extra))
    console.log(`borrador en hlry-borrador/: ${goals} goal(s), ${tareas} tarea(s)`)
    if (sinComprobacion.length) console.log(`completa la comprobación de: ${sinComprobacion.join(', ')}`)
  } else if (orden === 'cola') {
    if (extra === 'anadir') {
      if (!cuarto) throw new Error('falta el plan: hlry cola <carpeta> anadir <plan.json>')
      const texto = readFileSync(resolve(cuarto), 'utf8')
      const errores = validarPlan(JSON.parse(texto), raiz)
      if (errores.length) throw new Error(`plan no válido:\n- ${errores.join('\n- ')}`)
      // Se muestra exactamente el texto que se va a guardar.
      mostrarOrdenes(JSON.parse(texto))
      // Encolar es aprobar: lo hace una persona.
      await confirmar('"hlry cola anadir"', 'Escribe "si" para aprobarlo y ponerlo en cola: ')
      console.log(`en la cola, posición ${encolar(raiz, texto)}`)
    } else if (extra === 'quitar') quitar_(raiz, Number(cuarto))
    else if (extra === 'subir') subir(raiz, Number(cuarto))
    else {
      const lista = cola(raiz)
      console.log(lista.length ? lista.map((p, i) => `${i + 1}. ${p.objetivo}`).join('\n') : 'la cola está vacía')
    }
  } else if (orden === 'mutar') {
    if (!estaAprobado(raiz)) throw new Error('plan sin aprobar')
    for (const i of mutar(raiz, cargarPlan(r.plan), extra))
      console.log(i.motivo ? `${i.tarea}: ${i.motivo}` : `${i.tarea}: notó ${i.detectadas} de ${i.probadas} cambios${i.probadas && !i.detectadas ? '  <- la comprobación no protege nada' : ''}`)
  } else if (orden === 'actualizar') {
    process.exitCode = actualizar(jalar)
  } else if (orden === 'desinstalar') {
    if (todo) await confirmar('"hlry desinstalar --todo"', 'Se borran aprobaciones, estados y permisos. Escribe "si": ')
    for (const l of desinstalar(todo)) console.log(l)
  } else if (orden === 'gancho-agy-guardia') {
    console.log(guardiaAgy(readFileSync(0, 'utf8')))
  } else if (orden === 'planificar') {
    if (!idea) throw new Error('falta --idea "..."')
    const contexto = await definir()
    if (contexto === null) process.exit(3)
    const { errores, avisos } = await planificar(raiz, idea, adaptador(), 3, contexto)
    for (const a of avisos) console.log(`aviso: ${a}`)
    if (errores.length) throw new Error(`borrador incompleto:\n- ${errores.join('\n- ')}`)
    console.log('borrador en hlry-borrador/; revísalo y ejecuta "hlry adoptar"')
  } else if (orden === 'adoptar') {
    adoptar(raiz)
    console.log('copiado a .hlry/; revisa y ejecuta "hlry aprobar"')
  } else if (orden === 'validar') {
    const plan = cargarPlan(r.plan)
    console.log(`plan válido: ${plan.goals.length} goal(s), ${plan.goals.flatMap(g => g.tareas).length} tarea(s)`)
    if (explicarPlan) for (const a of explicar(plan, tamanoGoal(raiz))) console.log(`aviso: ${a}`)
    comprobarTamano(plan)
    const mapa = join(r.dir, 'mapa.json')
    if (existsSync(mapa)) {
      const { errores, avisos } = validarMapa(JSON.parse(readFileSync(mapa, 'utf8')), plan)
      for (const a of avisos) console.log(`aviso: ${a}`)
      if (errores.length) throw new Error(`mapa no válido:\n- ${errores.join('\n- ')}`)
    }
  } else if (orden === 'aprobar') {
    const vista = huella(r.plan)
    const plan = cargarPlan(r.plan)
    console.log(textoAprobacion(raiz, plan))
    comprobarTamano(plan)
    await confirmar('"hlry aprobar"', 'Escribe "si" para aprobar: ')
    console.log('comprobando que cada tarea falle antes de trabajar…')
    const ya = verdes(raiz, plan, (t, i, n) => console.log(`  (${i}/${n}) ${t}`))
    if (ya.length && !admitirVerdes)
      throw new Error(`no aprobado: estas comprobaciones ya pasan y no demuestran nada: ${ya.join(', ')}\nCorrígelas, o repite con --admitir-verdes si es a propósito`)
    console.log(`aprobado: ${aprobar(raiz, [], vista).slice(0, 12)}`)
  } else if (orden === 'empezar') {
    const paso = empezar(raiz, motor === 'goal' || motor === 'casillas' ? motor : undefined, sigue, gitDado === 'no' || gitDado === 'commit' || gitDado === 'subir' ? gitDado : undefined)
    // Lanzar es pedir que trabaje sin preguntar; en modo cuidado ya se preguntó antes.
    if (paso && rige(raiz, 'permiso') === 'dar') (deAgy ? darAgy : dar)(raiz)
    console.log(JSON.stringify(paso))
  } else if (orden === 'tablero') {
    if (deAgy) {
      refrescarCuota()
      if (!unaVez) setInterval(refrescarCuota, 60_000).unref()
    }
    await panelGrande(raiz, unaVez, durante)
  } else if (orden === 'correr') {
    let cortes = 0
    const cortar = () => {
      if (cortes++) process.exit(130)
      writeFileSync(r.parar, '')
      console.log('parando al terminar el turno; otro Ctrl+C corta ya')
    }
    process.on('SIGINT', cortar)
    const fin = await correr({ raiz, adaptador: adaptador(), avisar: t => console.log(t) })
    process.removeListener('SIGINT', cortar)
    if (cortes) rmSync(r.parar, { force: true })
    console.log(`fin: ${fin}`)
    avisarSistema(`correr terminó: ${fin}`)
    process.exitCode = fin === 'completado' ? 0 : 1
  } else if (orden === 'comprobar') {
    // Ejecuta órdenes del plan, así que exige el mismo visto bueno que correr.
    if (!estaAprobado(raiz)) throw new Error('plan sin aprobar')
    const goal = cargarPlan(r.plan).goals.find(g => g.id === extra)
    if (!goal) throw new Error(`no existe el goal ${extra}`)
    const res = comprobar(raiz, [...goal.tareas.flatMap(t => t.comprobacion), ...(goal.comprobacion ?? [])])
    console.log(`${res.resumen}\n${res.salida}`)
    process.exitCode = res.ok ? 0 : 1
  } else if (orden === 'vigilar') {
    const texto = vigilar(raiz)
    console.log(texto ? `Pega esto en tu sesión; al terminar cada turno se comprobará y seguirá solo.\n\n${texto}` : 'no quedan goals pendientes')
  } else if (orden === 'goal') {
    if (!estaAprobado(raiz)) throw new Error('plan sin aprobar')
    const plan = cargarPlan(r.plan)
    const estado = cargarEstado(raiz, plan)
    const goal = extra ? plan.goals.find(g => g.id === extra) : plan.goals.find(g => estado.goals[g.id]!.situacion === 'pendiente' && !enEspera(raiz).includes(g.id))
    if (!goal) throw new Error(extra ? `no existe el goal ${extra}` : 'no quedan goals pendientes')
    exportar(raiz, plan, estado)
    console.log(comandoGoal(goal, Number(ajuste(raiz, 'turnos') ?? 0)))
  } else if (orden === 'proponer') {
    if (!extra) throw new Error('falta el archivo: hlry proponer <carpeta> <goal.json>')
    const { id, quedan } = proponer(raiz, resolve(extra))
    console.log(`goal ${id} añadido; quedan ${quedan} por proponer`)
  } else if (orden === 'corregir') {
    const dicho = args.slice(2).join(' ').trim()
    if (dicho) console.log(corregir(raiz, dicho))
    else console.log(correcciones(raiz).map(c => `${c.id} ${c.texto}`).join('\n') || 'no hay correcciones pendientes')
  } else if (orden === 'casillas') {
    const plan = cargarPlan(r.plan)
    console.log(escribirCasillas(raiz, plan, cargarEstado(raiz, plan)))
  } else if (orden === 'exportar') {
    const plan = cargarPlan(r.plan)
    for (const d of exportar(raiz, plan, cargarEstado(raiz, plan))) console.log(d)
  } else if (orden === 'estado') {
    const plan = cargarPlan(r.plan)
    const estado = cargarEstado(raiz, plan)
    for (const g of plan.goals) {
      console.log(`${g.id} ${g.titulo}: ${estado.goals[g.id]!.situacion}`)
      for (const t of g.tareas) console.log(`  ${t.id} ${t.titulo}: ${estado.tareas[t.id]!.situacion}`)
    }
    console.log(resumen(estado))
  } else if (orden === 'reintentar') {
    const hechos = reintentar(raiz, extra)
    console.log(`vuelven a pendiente: ${hechos.join(', ')}; lánzalo con /hlry empezar`)
  } else if (orden === 'limpiar') {
    const { carpetas, archivos } = sobras()
    if (!archivos.length) console.log('no sobra nada')
    else {
      if (carpetas.length) console.log(`carpetas que ya no existen:\n  ${carpetas.join('\n  ')}`)
      console.log(`se borrarían ${archivos.length} archivo(s) de hlry; tus proyectos no se tocan`)
      // Sin terminal solo se mira.
      if (process.stdin.isTTY) {
        await confirmar('"hlry limpiar"', 'Si alguna está en un disco desconectado, responde que no. Escribe "si" para borrar: ')
        limpiar(archivos)
        console.log(`borrados ${archivos.length}`)
      }
    }
  } else if (orden === 'pedir') {
    // En agy la guardia la recoge antes de que se ejecute; aquí no hace nada.
    console.log('Esto no hace nada aquí. En Claude Code usa la herramienta "lanzar"; en agy hlry lo recoge solo, con el ajuste "control" encendido.')
  } else if (orden === 'detener') {
    mkdirSync(r.dir, { recursive: true })
    writeFileSync(r.parar, '')
    console.log('se detendrá al terminar el turno en curso')
  } else if (orden === 'seguir') {
    if (existsSync(r.parar)) rmSync(r.parar)
    console.log('STOP quitado')
  } else {
    console.log(AYUDA)
    process.exitCode = orden ? 2 : 0
  }
} catch (error) {
  apuntar(raiz, `falló "${orden}"`, (error as Error).message)
  console.error((error as Error).message)
  process.exitCode = 1
}
