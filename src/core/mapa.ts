// Mapa de capas y áreas del proyecto destino, ligado a las tareas del plan.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plan } from './plan.ts'

export type Mapa = { capas: { id: string; nombre: string; areas: { id: string; nombre: string; skills?: string[] }[] }[] }

export function validarMapa(mapa: any, plan?: Plan): { errores: string[]; avisos: string[] } {
  const errores: string[] = []
  const avisos: string[] = []
  if (!Array.isArray(mapa?.capas) || mapa.capas.length === 0) return { errores: ['el mapa no tiene "capas"'], avisos }
  const areas = new Set<string>()
  const capas = new Set<string>()
  for (const c of mapa.capas) {
    if (!c?.id || !c?.nombre) errores.push('capa sin "id" o "nombre"')
    if (capas.has(c?.id)) errores.push(`capa repetida: ${c.id}`)
    capas.add(c?.id)
    if (!Array.isArray(c?.areas) || c.areas.length === 0) errores.push(`capa ${c?.id}: sin áreas`)
    for (const a of c?.areas ?? []) {
      if (!a?.id || !a?.nombre) errores.push(`capa ${c.id}: área sin "id" o "nombre"`)
      if (areas.has(a?.id)) errores.push(`área repetida: ${a.id}`)
      areas.add(a?.id)
    }
  }
  if (plan) {
    const usadas = new Set<string>()
    for (const t of plan.goals.flatMap(g => g.tareas)) {
      if (!t.area) errores.push(`tarea ${t.id}: sin "area"`)
      else if (!areas.has(t.area)) errores.push(`tarea ${t.id}: el área ${t.area} no está en el mapa`)
      else usadas.add(t.area)
    }
    for (const a of areas) if (!usadas.has(a)) avisos.push(`área sin tareas: ${a}`)
  }
  return { errores, avisos }
}

/** Lo que la IA debe saber del área de una tarea: su nombre y las skills que el mapa le asigna. */
export function contextoArea(raiz: string, area?: string): string {
  if (!area) return ''
  const ruta = join(raiz, '.hlry/mapa.json')
  const mapa: Mapa | null = existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')) : null
  const a = mapa?.capas.flatMap(c => c.areas).find(x => x.id === area)
  if (!a) return ''
  return `Área: ${a.nombre}.${a.skills?.length ? ` Antes de trabajar usa estas skills: ${a.skills.join(', ')}.` : ''}`
}
