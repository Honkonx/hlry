// "/hlry biblioteca": la encuesta con ventanas, sin gastar turnos de la IA.
import { negado, nodo, preguntaSi, preguntar } from './puente.ts'

const RAPIDO = 'Lo recomendado'
const UNA = 'Elegir una por una'

export async function biblioteca($: any): Promise<string> {
  const raiz = await $.session.cwd()
  const r = await nodo($, 'cli/hlry.ts', ['biblioteca', raiz, '--json'])
  if (!r.ok) return r.texto
  const { preguntas, deducidas, recomendadas } = JSON.parse(r.texto.split('\n').at(-1)!)

  const modo = await preguntar($, 'hlry biblioteca: ¿cómo elijo las piezas de este proyecto?', [RAPIDO, UNA])
  if (modo !== RAPIDO && modo !== UNA) return negado('Sin cambios.')
  const respuestas: Record<string, number> = { ...recomendadas }
  // Qué es el proyecto no tiene una respuesta recomendable: si no se ve, se pregunta.
  for (const p of preguntas.filter((p: any) => modo === UNA || (p.id === 'tipo' && !('tipo' in deducidas)))) {
    const textos: string[] = p.opciones.map((o: any) => o.texto)
    const n = textos.indexOf((await preguntar($, `hlry: ${p.pregunta}`, textos)) ?? '')
    // Sin una de las opciones no se sigue: nada se instala a medias.
    if (n < 0) return negado('Sin cambios.')
    respuestas[p.id] = n
  }

  const orden = ['biblioteca', raiz, '--respuestas', JSON.stringify(respuestas)]
  const vista = await nodo($, 'cli/hlry.ts', orden)
  if (!vista.ok) return vista.texto
  if (!(await preguntaSi($, `${vista.texto}\n¿Instalar?`, 'Sí, instalar'))) return negado('Sin cambios.')
  return (await nodo($, 'cli/hlry.ts', [...orden, '--instalar'])).texto
}
