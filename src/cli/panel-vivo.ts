// El panel grande: una foto, o en vivo hasta pulsar q.
import { tablero } from '../core/tablero.ts'

export async function panelGrande(raiz: string, unaVez: boolean, durante?: string): Promise<void> {
  const salida = process.stdout
  if (unaVez) console.log(tablero(raiz, Date.now(), { ancho: salida.columns ?? 90, color: Boolean(salida.isTTY) }))
  else {
    const pintar = () => {
      let texto: string
      try {
        texto = tablero(raiz, Date.now(), { ancho: salida.columns ?? 90, alto: (salida.rows ?? 40) - 1, color: !process.env.NO_COLOR })
      } catch (error) {
        // Se puede leer un archivo a medio escribir: se reintenta en la vuelta siguiente.
        texto = `esperando datos: ${(error as Error).message}`
      }
      // Se reescribe desde arriba, sin borrar la pantalla: así no parpadea.
      salida.write(`\x1b[H${texto.replaceAll('\n', '\x1b[K\n')}\x1b[K\n q para salir\x1b[K\x1b[J`)
    }
    // Pantalla aparte y sin cursor; al salir la terminal queda como estaba.
    salida.write('\x1b[?1049h\x1b[?25l')
    pintar()
    const reloj = setInterval(pintar, 2000)
    salida.on('resize', pintar)
    await new Promise<void>(listo => {
      process.on('SIGINT', () => listo())
      if (process.stdin.isTTY) {
        process.stdin.setRawMode(true)
        process.stdin.on('data', d => /^[q\x03\x1b]$/i.test(String(d)) && listo())
      }
      // "--durante" es para probarlo sin dejar una pestaña abierta.
      if (durante) setTimeout(listo, Number(durante) * 1000)
    })
    clearInterval(reloj)
    salida.off('resize', pintar)
    salida.write('\x1b[?25h\x1b[?1049l')
    if (process.stdin.isTTY) process.stdin.setRawMode(false)
    process.stdin.pause()
  }
}
