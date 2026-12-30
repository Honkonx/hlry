// El panel y la franja. Solo dibujan lo que hay en la vista.
import type { Register } from 'claude-code'

import { leerVista, PANEL } from './vista.ts'

const NEGRO = '#0c0c0c'
const BLANCO = '#e6e6e6'
const TENUE = '#8a8a8a'
const BORDE = '#4a4a4a'
const VERDE = '#16a34a'
const AZUL = '#3b9ce2'
const ROJO = '#e5484d'
const AMARILLO = '#d4a017'
const TONO: Record<string, string> = { hecha: VERDE, cerrado: VERDE, en_curso: AZUL, bloqueada: ROJO, bloqueado: ROJO }
const MARCA: Record<string, string> = { hecha: '[x]', cerrado: '[x]', bloqueada: '[~]', bloqueado: '[~]', en_curso: '[>]' }

export function dibujar(on: Parameters<Register>[0], franja: () => string | undefined): void {
  // En el modo clásico, una línea fija sobre la entrada mientras haya plan.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const v = await leerVista($)
    if ((e as any).viewport?.isFullscreen !== false || (e.props as any).hasSurvey || !v.total || franja() === 'no') return next(e)
    const { Text } = $.ui.resolve(e)
    const [, hechas, de] = /^(\d+) de (\d+)/.exec(v.total) ?? []
    const llenas = Number(de) ? Math.round((Number(hechas) / Number(de)) * 10) : 0
    return (
      <Text wrap="truncate-end">
        <Text bold>hlry </Text>
        <Text color={VERDE}>{'█'.repeat(llenas)}</Text>
        <Text color={BORDE}>{'░'.repeat(10 - llenas)}</Text>
        <Text color={TENUE}> {hechas}/{de} · </Text>
        <Text>{v.fase}</Text>
      </Text>
    )
  })

  // Negro y con pocas cajas, como el tablero. Los colores van fijos para que se lea con cualquier tema.
  on('ui.render', { component: 'Pane', requestId: PANEL }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const v = await leerVista($)
    const ancho = Math.max(10, ((e.props as any).bodyColumns ?? 40) - 6)
    const [, hechas, de] = /^(\d+) de (\d+)/.exec(v.total) ?? []
    const llenas = Number(de) ? Math.round((Number(hechas) / Number(de)) * ancho) : 0
    const colorFase = v.fase.startsWith('Terminado') ? VERDE : v.fase.startsWith('Parado') ? ROJO : v.fase.startsWith('Sin empezar') ? TENUE : AZUL
    // Cada dato en una línea: lo largo se corta, no empuja lo demás.
    const linea = (color: string, texto: any) => <Text color={color} wrap="truncate-end">{texto}</Text>
    // Encima de la entrada hay pocas filas: cuatro líneas y nada más.
    if ((e.props as any).placement === 'inline') {
      const corto = Math.min(24, ancho)
      const hasta = Number(de) ? Math.round((Number(hechas) / Number(de)) * corto) : 0
      return (
        <Box flexDirection="column" backgroundColor={NEGRO} paddingX={1}>
          {v.fase ? linea(colorFase, v.fase) : linea(TENUE, v.aviso)}
          {v.total ? (
            <Text wrap="truncate-end">
              <Text color={VERDE}>{'█'.repeat(hasta)}</Text>
              <Text color={BORDE}>{'░'.repeat(corto - hasta)}</Text>
              <Text color={TENUE}> {v.total}</Text>
            </Text>
          ) : null}
          {v.preguntas.length ? linea(AMARILLO, `${v.preguntas.length} pregunta(s) para ti`) : null}
          {linea(BLANCO, v.paso)}
        </Box>
      )
    }
    const caja = (titulo: string, hijos: any) => (
      <Box flexDirection="column" borderStyle="round" borderColor={BORDE} paddingX={1}>
        <Text bold color={BLANCO}>{titulo}</Text>
        {hijos}
      </Box>
    )
    return (
      <Box flexDirection="column" backgroundColor={NEGRO} paddingX={1} minHeight={(e.props as any).scroll?.bodyRows}>
        {caja('hlry', [
          v.fase ? linea(colorFase, v.fase) : null,
          linea(TENUE, v.aviso),
          linea(BLANCO, v.paso),
        ])}
        {v.total
          ? caja('avance', [
              <Text color={VERDE}>{'█'.repeat(llenas)}<Text color={BORDE}>{'░'.repeat(ancho - llenas)}</Text></Text>,
              <Text color={TENUE}>{v.total}</Text>,
            ])
          : null}
        {v.filas.length
          ? caja('goals', v.filas.map((f: import("../types/index.d.ts").Fila) => linea(TONO[f.situacion] ?? TENUE, `${MARCA[f.situacion] ?? '[ ]'} ${f.id} ${f.texto}`)))
          : null}
        {v.preguntas.length ? caja('Preguntas para ti', v.preguntas.map((p: string) => <Text color={AMARILLO}>{p}</Text>)) : null}
      </Box>
    )
  })
}
