// Los proyectos aprobados en este equipo, con su avance.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { cargarEstado, rutaPersonal, rutas } from './estado.ts'
import { cargarPlan } from './plan.ts'

export function listarProyectos(): string[] {
  // El registro de cualquier ruta sirve para saber en qué carpeta viven todos.
  const registro = dirname(rutaPersonal(process.cwd(), 'proyectos'))
  if (!existsSync(registro)) return []
  return readdirSync(registro)
    .map(f => readFileSync(`${registro}/${f}`, 'utf8').trim())
    .filter(raiz => existsSync(rutas(raiz).plan))
    .sort()
    .map(raiz => {
      try {
        const estado = cargarEstado(raiz, cargarPlan(rutas(raiz).plan))
        const tareas = Object.values(estado.tareas)
        return `${tareas.filter(t => t.situacion === 'hecha').length}/${tareas.length}  ${raiz}`
      } catch {
        return `plan no válido  ${raiz}`
      }
    })
}
