#!/usr/bin/env node
// Servidor MCP por stdio: consultar y frenar la corrida. No aprueba planes ni ejecuta órdenes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { cargarEstado, estaAprobado, rutas } from '../core/estado.ts'
import { cargarPlan } from '../core/plan.ts'
import { registrar } from '../core/registro.ts'

const carpeta = { type: 'string', description: 'Carpeta del proyecto; por defecto la actual' }
const HERRAMIENTAS = [
  { name: 'hlry_estado', description: 'Situación de goals y tareas, y si el plan está aprobado', inputSchema: { type: 'object', properties: { carpeta } } },
  { name: 'hlry_diario', description: 'Últimos eventos de la corrida', inputSchema: { type: 'object', properties: { carpeta, cantidad: { type: 'number' } } } },
  { name: 'hlry_detener', description: 'Pide al supervisor que pare al terminar el turno en curso', inputSchema: { type: 'object', properties: { carpeta } } },
  { name: 'hlry_preguntar', description: 'Deja una pregunta para el usuario sin detener el trabajo', inputSchema: { type: 'object', properties: { carpeta, texto: { type: 'string' } }, required: ['texto'] } },
]

export function usar(nombre: string, args: any = {}): string {
  const raiz = resolve(args.carpeta ?? process.env.CLAUDE_PROJECT_DIR ?? '.')
  const r = rutas(raiz)
  if (nombre === 'hlry_estado') {
    const plan = cargarPlan(r.plan)
    const e = cargarEstado(raiz, plan)
    const filas = plan.goals.flatMap(g => [
      `${g.id} ${g.titulo}: ${e.goals[g.id]!.situacion}`,
      ...g.tareas.map(t => `  ${t.id} ${t.titulo}: ${e.tareas[t.id]!.situacion}`),
    ])
    return [`objetivo: ${plan.objetivo}`, `aprobado: ${estaAprobado(raiz) ? 'sí' : 'no'}`, ...filas].join('\n')
  }
  if (nombre === 'hlry_diario') {
    if (!existsSync(r.diario)) return 'sin eventos'
    return readFileSync(r.diario, 'utf8').trim().split('\n').filter(l => !l.includes('"actividad"')).slice(-(Number(args.cantidad) || 20)).join('\n')
  }
  if (nombre === 'hlry_detener') {
    mkdirSync(r.dir, { recursive: true })
    writeFileSync(r.parar, '')
    return 'STOP creado'
  }
  if (nombre === 'hlry_preguntar') {
    const texto = String(args.texto ?? '').replace(/\s+/g, ' ').trim()
    if (!texto) throw new Error('falta "texto"')
    registrar(raiz, '-', `PREGUNTA: ${texto}`)
    return 'pregunta anotada'
  }
  throw new Error(`herramienta desconocida: ${nombre}`)
}

/** Responde un mensaje JSON-RPC; null si es una notificación. */
export function responder(m: any): object | null {
  if (m.id === undefined) return null
  const ok = (result: object) => ({ jsonrpc: '2.0', id: m.id, result })
  if (m.method === 'initialize')
    return ok({ protocolVersion: m.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'hlry', version: '0.2.0' } })
  if (m.method === 'ping') return ok({})
  if (m.method === 'tools/list') return ok({ tools: HERRAMIENTAS })
  if (m.method === 'tools/call') {
    try {
      return ok({ content: [{ type: 'text', text: usar(m.params?.name, m.params?.arguments) }] })
    } catch (error) {
      return ok({ content: [{ type: 'text', text: (error as Error).message }], isError: true })
    }
  }
  return { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'método desconocido' } }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createInterface({ input: process.stdin }).on('line', linea => {
    let mensaje: unknown
    try {
      mensaje = JSON.parse(linea)
    } catch {
      return
    }
    const respuesta = responder(mensaje)
    if (respuesta) process.stdout.write(JSON.stringify(respuesta) + '\n')
  })
}
