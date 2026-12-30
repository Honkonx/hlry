// Guarda el plan terminado (o hecho a mano) y deja el proyecto limpio para otro.
import { existsSync, lstatSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { ocupado } from './cerrojo.ts'
import { ignorarEstado, rutaPersonal, rutas } from './estado.ts'

// El plan va primero: en cuanto no está, nada se lanza. El mapa del proyecto se queda.
const DEL_PLAN = ['plan.json', 'estado.json', 'diario.jsonl', 'plan.md', 'goals', 'revisiones', 'resumen.md', 'informe.md', 'decisiones.md', 'preguntas.md', 'definicion.md', 'sesion.json', 'aprobacion-detalle.md', 'registro.log']

/** Devuelve la carpeta donde quedó, relativa al proyecto. */
export function archivar(raiz: string, ahora = new Date()): string {
  const r = rutas(raiz)
  if (!existsSync(r.plan)) throw new Error('no hay plan que archivar')
  if (ocupado(raiz)) throw new Error('"hlry correr" está trabajando en este proyecto: páralo antes')
  if (lstatSync(r.dir).isSymbolicLink()) throw new Error('.hlry es un enlace: no se mueve nada a través de él')
  ignorarEstado(raiz)
  const fecha = ahora.toISOString().slice(0, 19).replace('T', '-').replaceAll(':', '')
  let nombre = fecha
  for (let n = 2; existsSync(join(r.dir, 'archivo', nombre)); n++) nombre = `${fecha}-${n}`
  const destino = join(r.dir, 'archivo', nombre)
  mkdirSync(destino, { recursive: true })
  for (const archivo of DEL_PLAN) if (existsSync(join(r.dir, archivo))) renameSync(join(r.dir, archivo), join(destino, archivo))
  for (const suelto of ['avance.txt', 'STOP', 'vigilar.json']) rmSync(join(r.dir, suelto), { force: true })
  // La aprobación y el estado eran de ese plan.
  for (const tipo of ['estados', 'vigilancias', 'aprobados'] as const) rmSync(rutaPersonal(raiz, tipo), { force: true })
  for (const marca of ['goal', 'objetivo']) rmSync(`${rutaPersonal(raiz, 'aprobados')}.${marca}`, { force: true })
  return `.hlry/archivo/${nombre}`
}
