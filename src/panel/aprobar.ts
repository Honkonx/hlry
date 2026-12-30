// Lo ejecuta el panel de Claude Code después de que la persona responda en su diálogo.
import { conLimites, goalAprobado, tamanoGoal } from '../core/ajustes.ts'
import { avisoDeTamano, fueraDeTamano } from '../core/tamano.ts'
import { apuntar } from '../core/diagnostico.ts'
import { textoAprobacion } from '../core/dialogo.ts'
import { aprobar, avance, enEspera, estaAprobado, huella, ignorarEstado, rutas, siguienteGoal } from '../core/estado.ts'
import { cargarPlan } from '../core/plan.ts'
import { verdes } from '../core/verdes.ts'

const [raiz = '.', modo = '', ...opciones] = process.argv.slice(2)
try {
  const actual = huella(rutas(raiz).plan)
  const plan = conLimites(raiz, cargarPlan(rutas(raiz).plan))
  if (modo === '--ver') {
    // Si solo queda lo que propuso la IA, falta tu sí.
    const soloEspera = enEspera(raiz).length > 0 && !siguienteGoal(raiz)
    console.log(`${textoAprobacion(raiz, plan)}\nestado:${!soloEspera && estaAprobado(raiz) && goalAprobado(raiz, siguienteGoal(raiz) ?? '') ? 'aprobado' : 'sin-aprobar'}\nhuella:${actual}`)
  } else {
    const vista = modo.replace('--huella=', '')
    const cambiado = () => huella(rutas(raiz).plan) !== vista
    if (cambiado()) throw new Error('el plan cambió desde que lo viste: vuelve a usar /hlry aprobar')
    const medidas = tamanoGoal(raiz)
    const fuera = fueraDeTamano(plan, medidas)
    if (medidas.exigir && fuera.length) throw new Error(avisoDeTamano(fuera))
    ignorarEstado(raiz)
    const ya = verdes(raiz, plan, (t, i, n) => avance(raiz, `${i}/${n} ${t}`))
    avance(raiz, null)
    if (ya.length && !opciones.includes('--admitir-verdes'))
      throw new Error(`estas comprobaciones ya pasan y no demuestran nada: ${ya.join(', ')}\nCorrígelas, o usa /hlry aprobar --admitir-verdes si es a propósito`)
    // Las comprobaciones acaban de ejecutarse: pudieron reescribir el plan.
    if (cambiado()) throw new Error('el plan cambió mientras se comprobaba')
    console.log(`aprobado ${aprobar(raiz).slice(0, 12)}${ya.length ? ` (ya pasaban: ${ya.join(', ')})` : ''}`)
  }
} catch (error) {
  apuntar(raiz, modo === '--ver' ? 'no se pudo enseñar el plan' : 'no se aprobó', (error as Error).message)
  console.error((error as Error).message)
  process.exit(1)
}
