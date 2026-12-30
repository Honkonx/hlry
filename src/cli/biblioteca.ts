// La orden "hlry biblioteca": la encuesta en la terminal, o por partes para el plugin.
import { createInterface } from 'node:readline/promises'
import { deducir, elegir, instalarDeBiblioteca, pendientes, recomendadas, resumenDeEleccion, type Para, type Pregunta, type Respuestas } from '../core/biblioteca.ts'

export type Peticion = { json?: boolean; respuestas?: string; instalar?: boolean; para: Para }

const hecho = ({ puestas, yaEstaban }: ReturnType<typeof instalarDeBiblioteca>) =>
  [`Instaladas ${puestas.length} piezas.`, ...(yaEstaban.length ? [`Sin tocar, porque ya estaban: ${yaEstaban.join(', ')}`] : []), 'Se notan al abrir una sesión nueva.'].join('\n')

async function preguntar(raiz: string, para: Para): Promise<void> {
  const lineas = createInterface({ input: process.stdin, output: process.stdout })
  const uno = async ({ pregunta, opciones }: Pick<Pregunta, 'pregunta' | 'opciones'>): Promise<number> => {
    const lista = opciones.map((o, i) => `  ${i + 1}) ${o.texto}`).join('\n')
    for (;;) {
      const r = (await lineas.question(`\n${pregunta}\n${lista}\n> [1] `)).trim()
      const n = r ? Number(r) - 1 : 0
      if (opciones[n]) return n
    }
  }
  try {
    const rapido = /^(s[ií])?$/i.test((await lineas.question('¿Usar lo recomendado? [sí] / no para elegir una por una: ')).trim())
    let respuestas: Respuestas = recomendadas(raiz)
    // Qué es el proyecto no tiene una respuesta recomendable: si no se ve, se pregunta.
    const faltan = rapido ? pendientes(raiz).filter(p => p.id === 'tipo') : pendientes(raiz, true)
    for (const p of faltan) respuestas = { ...respuestas, [p.id]: await uno(p) }
    const piezas = elegir(respuestas)
    console.log(`\n${resumenDeEleccion(raiz, piezas, para)}`)
    if (!/^s[ií]$/i.test((await lineas.question('¿Instalar? [sí/no] ')).trim())) return console.log('Sin cambios.')
    console.log(hecho(instalarDeBiblioteca(raiz, piezas, para)))
  } finally {
    lineas.close()
  }
}

export async function ordenBiblioteca(raiz: string, { json, respuestas, instalar, para }: Peticion): Promise<void> {
  if (json) return console.log(JSON.stringify({ preguntas: pendientes(raiz, true), deducidas: deducir(raiz), recomendadas: recomendadas(raiz) }))
  if (respuestas) {
    const piezas = elegir(JSON.parse(respuestas))
    return console.log(instalar ? hecho(instalarDeBiblioteca(raiz, piezas, para)) : resumenDeEleccion(raiz, piezas, para))
  }
  if (!process.stdin.isTTY) return console.log('"hlry biblioteca" hace preguntas: ejecútala en una terminal, o escribe /hlry biblioteca.')
  await preguntar(raiz, para)
}
