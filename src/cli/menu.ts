// La ventana de ajustes en la terminal.
import { createInterface } from 'node:readline/promises'
import { retirarSiPregunta } from '../core/abrir.ts'
import { AJUSTES, consecuencia, fijarAjuste, verAjustes, type Clave } from '../core/ajustes.ts'

export async function menuAjustes(raiz: string, paraTodo: boolean): Promise<void> {
  const pregunta = createInterface({ input: process.stdin, output: process.stdout })
  const claves = Object.keys(AJUSTES) as Clave[]
  let todos = paraTodo
  for (;;) {
    // Pantalla limpia en cada vuelta: solo se ve la lista y la pregunta.
    process.stdout.write('\x1b[2J\x1b[H')
    console.log(`\n \x1b[1mhlry\x1b[0m\x1b[90m · ajustes ${todos ? 'de todos tus proyectos' : 'de este proyecto'}\x1b[0m\n\n${verAjustes(raiz, true)}\n\n  \x1b[90m g\x1b[0m  guardar para ${todos ? 'este proyecto' : 'todos tus proyectos'}\n`)
    const pedido = (await pregunta.question(' Número o letra (Intro para salir): ')).trim().toLowerCase()
    if (pedido === 'g') {
      todos = !todos
      continue
    }
    const clave = claves[Number(pedido) - 1]
    if (!clave) break
    const { frase, valores, rango } = AJUSTES[clave] as { frase: string; valores: readonly string[]; rango?: readonly [number, number] }
    console.log(`\n \x1b[1m${clave}\x1b[0m\x1b[90m · ${frase}\x1b[0m`)
    const dicho = (await pregunta.question(rango ? ` De ${rango[0]} a ${rango[1]}, o "a" para automático: ` : ` ${valores.map((x, i) => `${i + 1}) ${x}`).join('   ')}   a) automático: `)).trim()
    const valor = dicho === 'a' ? 'auto' : rango ? dicho : valores[Number(dicho) - 1]
    if (!valor) continue
    const aviso = consecuencia(clave, valor)
    if (aviso && !/^s[ií]?$/i.test((await pregunta.question(` Ojo: ${aviso} ¿Lo activo? (s/N): `)).trim())) continue
    try {
      fijarAjuste(raiz, clave, valor, todos)
      retirarSiPregunta(raiz, clave)
    } catch (error) {
      await pregunta.question(` ${(error as Error).message} (Intro)`)
    }
  }
  pregunta.close()
}
