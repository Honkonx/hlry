// Señales de un plan flojo. No impide aprobar: ayuda a leerlo.
import type { Plan } from './plan.ts'
import { pruebasDe } from './blindaje.ts'
import { avisoDeTamano, fueraDeTamano, type Tamano } from './tamano.ts'

// Comprobaciones que aprueban sin mirar el resultado.
function flojas(plan: Plan): string[] {
  const tareas = plan.goals.flatMap(g => g.tareas)
  const casilla = tareas.filter(t => t.comprobacion.some(c => c.cmd.some(a => /\\?\[x\\?\]/i.test(a))))
  const veces = new Map<string, number>()
  for (const t of tareas) {
    const programas = t.comprobacion
      .filter(c => !c.cmd.some(a => /^(--test|pytest|vitest|jest)$/.test(a)))
      .flatMap(c => c.cmd.find(a => /\.(py|m?js|cjs|ts|sh|ps1|rb)$/i.test(a) && !/test/i.test(a)) ?? [])
    for (const p of new Set(programas)) veces.set(p, (veces.get(p) ?? 0) + 1)
  }
  const [programa, n] = [...veces].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]
  return [
    ...(casilla.length ? [`${casilla.length} tarea(s) comprueban una casilla que la propia IA puede marcar`] : []),
    ...(n >= 5 && n * 2 > tareas.length ? [`${n} de ${tareas.length} tareas se comprueban con ${programa}: mira que lea el resultado, no solo que esté marcado o que haya texto`] : []),
  ]
}

export function explicar(plan: Plan, medidas: Tamano = { min: 10, max: 20 }): string[] {
  const tamano = avisoDeTamano(fueraDeTamano(plan, medidas))
  const avisos: string[] = [...(tamano ? [tamano] : []), ...flojas(plan)]
  for (const g of plan.goals) {
    for (const t of g.tareas) {
      if (/\bgit\s+push\b|\bhacer push\b|\bpush a(l)? (repo|remoto|github)/i.test(t.instruccion))
        avisos.push(`tarea ${t.id}: pide un push y a la IA se le niega; quítalo y usa "hlry git . subir"`)
      const ordenes = t.comprobacion.map(c => c.cmd.join(' '))
      if (ordenes.every(o => /^(\S*node(\.exe)?"? (-v|--version)|true|echo\b|\S*node(\.exe)?"? -e (process\.exit\(0\))?$)/.test(o)))
        avisos.push(`tarea ${t.id}: su comprobación no puede fallar`)
      else if (ordenes.every(o => /existsSync|accessSync|^test -[ef]\b/.test(o)))
        avisos.push(`tarea ${t.id}: solo mira que el archivo exista; comprueba su contenido`)
      if (t.instruccion.length < 40) avisos.push(`tarea ${t.id}: instrucción muy corta; la IA no verá esta conversación`)
      if (t.instruccion.length > 2500) avisos.push(`tarea ${t.id}: instrucción muy larga; probablemente son varias tareas`)
      if (!t.protege?.length && !pruebasDe([t]).length && ordenes.some(o => /--test|pytest|vitest|jest/.test(o)))
        avisos.push(`tarea ${t.id}: ejecuta pruebas sin decir cuáles proteger ("protege")`)
      if (!t.area) avisos.push(`tarea ${t.id}: sin "area"`)
    }
    if (g.tareas.length > 3 && !g.revision) avisos.push(`goal ${g.id}: sin "revision": nadie mira lo que las comprobaciones no cubren`)
  }
  return avisos
}
