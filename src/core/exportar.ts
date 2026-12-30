// Carpeta por goal (plan, prompt y comando) para lanzarlo a mano con /goal.
// Se genera desde plan.json; no se edita.
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, relative } from 'node:path'
import { ajuste, ayudantesDe } from './ajustes.ts'
import { correcciones } from './correcciones.ts'
import { type Estado } from './estado.ts'
import { contextoArea } from './mapa.ts'
import type { Goal, Plan } from './plan.ts'
import { invitacion } from './proponer.ts'
import { vista } from './vista.ts'

const apartado = (titulo: string, lista?: string[]) => (lista?.length ? [`## ${titulo}`, ...lista.map(x => `- ${x}`), ''] : [])

export const delegacion = (ayudantes: number | null) =>
  ayudantes === null
    ? 'Si delegas en subagentes, lo que devuelvan lo compruebas tú.'
  : ayudantes === 3 && process.env.HLRY_HERRAMIENTA === 'agy'
    ? 'Si repartes trabajo, usa la orquestación de agy; lo que devuelvan lo compruebas tú.'
  : ayudantes > 0
    ? `Las tareas independientes se delegan a subagentes (máximo ${ayudantes} a la vez, sin anidar); lo que devuelvan lo compruebas tú.`
    : 'No delegues en subagentes: haz tú las tareas.'

/** Lo que la persona quiere que se deje hecho antes de dar un goal por terminado. */
export const pideCambios = (raiz: string, goal: string): boolean => {
  const ruta = join(raiz, '.hlry', 'revisiones', `${goal}.md`)
  return existsSync(ruta) && readFileSync(ruta, 'utf8').trim().endsWith('VEREDICTO: CAMBIOS')
}

export const alCerrar = (raiz: string, goal?: string) => [
  ...(goal && correcciones(raiz).length ? [`La persona probó el resultado y pide corregir esto; hazlo además de las tareas y di cómo lo comprobaste: ${correcciones(raiz).map(c => `${c.id}) ${c.texto}`).join(' ')}`] : []),
  ...(goal && pideCambios(raiz, goal) ? [`La revisión anterior de este goal pidió cambios: lee entero \`.hlry/revisiones/${goal}.md\` y resuelve cada punto antes de darlo por hecho.`] : []),
  ...(ajuste(raiz, 'documentar') === 'no' ? [] : ['Antes de terminar, actualiza la documentación que el cambio dejó vieja y el registro de cambios.']),
  ...(ajuste(raiz, 'memoria') === 'no' ? [] : ['Guarda lo que otra sesión necesitará en `.memory/decisiones.md` y `.memory/lecciones.md`, añadiendo al final (no crees un archivo por goal), sin claves ni datos personales.']),
]

export function promptGoal(plan: Plan, goal: Goal, area: (id?: string) => string = () => '', ayudantes: number | null = 3, cierre: string[] = []): string {
  return [
    `# Goal ${goal.id}: ${goal.titulo}`,
    '',
    `Objetivo del proyecto: ${plan.objetivo}`,
    '',
    ...(goal.contexto ? ['## Contexto', goal.contexto, ''] : []),
    ...apartado('Restricciones', goal.restricciones),
    ...apartado('Fuera de alcance', goal.fueraDeAlcance),
    ...(goal.bloqueo ? ['## Cuándo parar', goal.bloqueo, ''] : []),
    ...apartado('Criterios que juzgará un revisor aparte', Array.isArray(goal.revision) ? goal.revision : undefined),
    '## Tareas, en orden de dependencias',
    ...goal.tareas.flatMap(t => [
      `- **${t.id} ${t.titulo}**${t.depende?.length ? ` (después de ${t.depende.join(', ')})` : ''}`,
      `  ${t.instruccion}`,
      ...(area(t.area) ? [`  ${area(t.area)}`] : []),
      `  Comprobación: \`${t.comprobacion.map(c => c.cmd.join(' ')).join(' ; ')}\``,
      ...(t.protege?.length ? [`  No se editan: ${t.protege.join(', ')}`] : []),
    ]),
    '',
    '## Protocolo',
    '1. Una tarea a la vez; muestra la salida de su comprobación antes de pasar a la siguiente.',
    '2. Tres intentos fallidos o el mismo error tres veces: anota el bloqueo y pasa a otra.',
    '3. No edites `.hlry/` ni las comprobaciones. Sin push ni acciones irreversibles: si la persona eligió subir, lo hace hlry al cerrar el goal.',
    '4. Decisiones que tomes: línea `DECISIÓN: ...`. Dudas para el usuario: `PREGUNTA: ...`.',
    '5. Que el goal se cumpla no significa que el producto esté aceptado: eso lo dice el usuario.',
    `6. ${delegacion(ayudantes)}`,
    '7. No te detengas a informar entre tareas: sigue hasta terminar el goal.',
    ...cierre.map((c, i) => `${8 + i}. ${c}`),
    '',
  ].join('\n')
}

/** Sin tope de turnos salvo que la persona ponga uno; las horas siempre tienen tope. */
export function comandoGoal(goal: Goal, turnos = 0): string {
  return (
    `/goal Lee .hlry/goals/${goal.id}/prompt.md y cumple sus tareas. Termina cuando la orden ` +
    `"hlry comprobar . ${goal.id}" salga con 0 y su salida completa se vea en la conversación, sin cambiar ` +
    `las pruebas ni saltarlas. ${goal.bloqueo ? 'Si se cumple lo de "Cuándo parar" del prompt, repórtalo y detente. ' : ''}Ante 3 fallos en una tarea, anota el bloqueo y sigue.${turnos > 0 ? ` Detente tras ${turnos} turnos.` : ''}`
  )
}

/** Archivos que tocan varios goals: conviene ejecutarlos en orden, no a la vez. */
export function solapes(plan: Plan): string[] {
  const usos = new Map<string, Set<string>>()
  for (const g of plan.goals)
    for (const f of g.tareas.flatMap(t => t.archivos ?? [])) usos.set(f, (usos.get(f) ?? new Set()).add(g.id))
  return [...usos].filter(([, g]) => g.size > 1).map(([f, g]) => `- ${f}: ${[...g].join(', ')}`)
}

// Un enlace dentro de .hlry no puede desviar la escritura fuera del proyecto.
export function carpetaSegura(raiz: string, ...partes: string[]): string {
  let dir = raiz
  for (const parte of partes) {
    dir = join(dir, parte)
    if (!existsSync(dir)) mkdirSync(dir)
    const dentro = relative(realpathSync.native(raiz), realpathSync.native(dir))
    if (dentro.startsWith('..') || isAbsolute(dentro)) throw new Error(`${dir} apunta fuera del proyecto`)
  }
  return dir
}

// Se borra antes de escribir: si el archivo era un enlace, no se sigue.
export function escribir(ruta: string, texto: string): void {
  rmSync(ruta, { force: true })
  writeFileSync(ruta, texto)
}

/** "solo": al vigilar basta la carpeta del goal en curso; con cientos, escribirlas todas tarda segundos. */
export function exportar(raiz: string, plan: Plan, estado: Estado, solo?: string): string[] {
  const base = carpetaSegura(raiz, '.hlry', 'goals')
  const compartidos = solapes(plan)
  if (compartidos.length) escribir(join(base, 'solapes.md'), `# Archivos compartidos entre goals\n\n${compartidos.join('\n')}\n`)
  return plan.goals.filter(g => !solo || g.id === solo).map(goal => {
    const dir = carpetaSegura(raiz, '.hlry', 'goals', goal.id)
    escribir(join(dir, 'prompt.md'), promptGoal(plan, goal, a => contextoArea(raiz, a), ayudantesDe(raiz), [...alCerrar(raiz, goal.id), ...invitacion(raiz, plan)]))
    escribir(join(dir, 'comando.md'), `# Comando del goal ${goal.id}\n\n\`\`\`\n${comandoGoal(goal, Number(ajuste(raiz, 'turnos') ?? 0))}\n\`\`\`\n`)
    escribir(join(dir, 'plan.md'), vista({ ...plan, goals: [goal] }, estado))
    return dir
  })
}
