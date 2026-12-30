// Lee .hlry y lo convierte en lo que enseñan el panel y la franja.
import { atom, read, update } from 'claude-code'

import type { Vista } from '../types/index.d.ts'

export const PANEL = 'hlry'
export const vista = atom({ plugin: 'hlry', key: 'vista' } as const, { fase: '', total: '', paso: '', aviso: 'Cargando…', filas: [], preguntas: [] } as Vista, {
  shape: 'vista-4',
})
// El panel solo LEE .hlry: quien escribe es el supervisor.
export async function cargar($: any): Promise<void> {
  const raiz = await $.session.cwd()
  let nueva: Vista
  try {
    const plan = JSON.parse(await $.fs.read(`${raiz}/.hlry/plan.json`))
    let estado: any = { goals: {}, tareas: {} }
    try {
      estado = JSON.parse(await $.fs.read(`${raiz}/.hlry/estado.json`))
    } catch {}
    let preguntas: string[] = []
    try {
      // Filas "| P-001 | fecha | tarea | texto |" de la tabla que escribe el supervisor.
      preguntas = (await $.fs.read(`${raiz}/.hlry/preguntas.md`))
        .split('\n')
        .filter((l: string) => l.startsWith('| P-'))
        .map((l: string) => {
          const [, id, , , ...texto] = l.split('|')
          return `${id!.trim()} ${texto.join('|').replace(/\|\s*$/, '').replaceAll('\\|', '|').trim()}`
        })
    } catch {}
    const tareas = plan.goals.flatMap((g: any) => g.tareas)
    const hechas = tareas.filter((t: any) => estado.tareas[t.id]?.situacion === 'hecha').length
    // Se lanza el primer goal pendiente, en el orden del plan, con sus dependencias cerradas.
    const de = (id: string): string => estado.goals[id]?.situacion ?? 'pendiente'
    const libres = plan.goals.filter((g: any) => de(g.id) === 'pendiente' && (g.depende ?? []).every((d: string) => de(d) === 'cerrado'))
    const [actual, despues] = libres
    const empezado = Object.keys(estado.tareas).length > 0
    // Las tareas solo del goal en el que se está (o del que se atascó).
    const foco = actual ?? plan.goals.find((g: any) => de(g.id) === 'bloqueado')
    const listas = (g: any) => g.tareas.filter((t: any) => estado.tareas[t.id]?.situacion === 'hecha').length
    nueva = {
      fase: !actual
        ? plan.goals.every((g: any) => de(g.id) === 'cerrado') ? 'Terminado' : 'Parado: queda algún goal bloqueado'
        : `${empezado ? 'Ahora' : 'Sin empezar; primero'}: ${actual.id} ${actual.titulo}${despues ? ` · después: ${despues.id}` : ''}`,
      total: `${hechas} de ${tareas.length} tareas hechas${estado.actualizado ? ` · visto ${new Date(estado.actualizado).toTimeString().slice(0, 5)}` : ''}`,
      preguntas,
      paso: actual
        ? empezado ? 'Sigue con /hlry empezar' : 'Empieza con /hlry aprobar y /hlry empezar'
        : plan.goals.every((g: any) => de(g.id) === 'cerrado') ? 'Mira /hlry resumen y guarda con /hlry archivar' : 'Mira /hlry resumen',
      aviso: plan.objetivo,
      filas: aLaVista(plan.goals, actual).flatMap((g: any) => [
        { id: g.id, texto: `${g.titulo} (${listas(g)}/${g.tareas.length})`, situacion: g.id === actual?.id && empezado ? 'en_curso' : de(g.id) },
        ...(g.id === foco?.id ? g.tareas.slice(0, 40) : []).map((t: any) => ({
          id: t.id,
          texto: `  ${t.titulo}${estado.tareas[t.id]?.situacion !== 'hecha' && estado.tareas[t.id]?.ultimoFallo ? ` · intento ${estado.tareas[t.id].intentos}: ${estado.tareas[t.id].ultimoFallo}` : ''}`,
          situacion: estado.tareas[t.id]?.situacion ?? 'pendiente',
        })),
      ]),
    }
  } catch {
    nueva = { fase: '', total: '', paso: 'Planifica con /hlry nuevo', aviso: 'Sin plan en .hlry/plan.json. Si se está planificando, aparecerá al escribirse.', filas: [], preguntas: [] }
  }
  // Aviso breve cuando un goal cambia de situación.
  const antes = await read($, vista)
  for (const f of nueva.filas) {
    const previa = antes.filas.find(x => x.id === f.id)
    if (previa && !f.texto.startsWith(' ') && previa.situacion !== f.situacion && /cerrado|bloqueado/.test(f.situacion))
      await $.ui.toast(`hlry: goal ${f.id} ${f.situacion}`)
  }
  await update($, vista, () => nueva)
}

// El panel se redibuja cada dos segundos: con cientos de goals se pintan los de alrededor.
function aLaVista(goals: any[], actual: any): any[] {
  const primero = Math.max(0, Math.min(goals.indexOf(actual) - 2, goals.length - 12))
  return goals.length > 12 ? goals.slice(primero, primero + 12) : goals
}

export async function leerVista($: any): Promise<Vista> {
  return read($, vista)
}
