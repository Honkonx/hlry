// Lo ejecuta el panel de Claude Code después de que la persona responda en su diálogo.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { cola, encolar, quitar, subir } from '../core/cola.ts'
import { textoAprobacion } from '../core/dialogo.ts'
import { rutas } from '../core/estado.ts'
import { cargarPlan } from '../core/plan.ts'

const [raiz = '.', accion = 'ver', dato = '', huella = ''] = process.argv.slice(2)
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
try {
  if (accion === 'ver') {
    const lista = cola(raiz)
    console.log(lista.length ? lista.map((p, i) => `${i + 1}. ${p.objetivo.replace(/\s+/g, ' ')}`).join('\n') : 'la cola está vacía')
  } else if (accion === 'quitar') quitar(raiz, Number(dato))
  else if (accion === 'subir') subir(raiz, Number(dato))
  else if (accion === 'mirar' || accion === 'anadir') {
    const ruta = resolve(raiz, dato)
    const texto = readFileSync(ruta, 'utf8')
    if (accion === 'mirar') {
      mkdirSync(rutas(raiz).dir, { recursive: true })
      console.log(`${textoAprobacion(raiz, cargarPlan(ruta))}\nhuella:${sha(texto)}`)
    } else {
      // Se encola el texto que la persona vio, no el que haya ahora.
      if (sha(texto) !== huella) throw new Error('el archivo cambió desde que lo viste')
      console.log(`en la cola, posición ${encolar(raiz, texto)}`)
    }
  } else throw new Error('usa: ver, anadir <plan.json>, quitar <n> o subir <n>')
} catch (error) {
  console.error((error as Error).message)
  process.exit(1)
}
