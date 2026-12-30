// Lo que el plugin usa para hablar con el sistema y con la persona.
export const mensaje = (e: unknown) => String((e as any)?.message ?? e)

// Instalado, el sistema está dentro del plugin; en el repositorio, un nivel arriba.
export async function sistema($: any, archivo: string): Promise<string> {
  const dentro = `${$.plugin.root}/src/${archivo}`
  try {
    await $.fs.read(dentro)
    return dentro
  } catch {
    return `${$.plugin.root}/../src/${archivo}`
  }
}

// Windows busca un programa antes en la carpeta actual que en el PATH: se lanza desde
// la de hlry, para que un "node.exe" puesto en el proyecto no se ejecute.
export const carpetaDe = (ruta: string) => ruta.replace(/[\\/][^\\/]*$/, '')

// Anotar nunca puede romper lo que se está haciendo.
export async function anotar($: any, paso: string, detalle = ''): Promise<void> {
  try {
    const programa = await sistema($, 'panel/registro.ts')
    await $.process.run(['node', programa, await $.session.cwd(), paso, detalle.slice(0, 600)], { cwd: carpetaDe(programa), timeoutMs: 15_000 })
  } catch {}
}

export async function nodo($: any, archivo: string, args: string[]): Promise<{ ok: boolean; texto: string }> {
  const programa = await sistema($, archivo)
  const r = await $.process.run(['node', programa, ...args], { cwd: carpetaDe(programa), timeoutMs: 600_000 })
  const hecho = { ok: r.exitCode === 0, texto: (r.exitCode === 0 ? r.stdout : r.stderr || r.stdout).trim() }
  // Los guiones de panel/ y la orden de terminal anotan sus propios errores; esto cubre que ni arranquen.
  if (!hecho.ok && !hecho.texto) await anotar($, `falló ${archivo} sin decir por qué`, `salida ${r.exitCode}`)
  return hecho
}

// Como nodo(), enseñando en la línea de estado por dónde va.
export async function conAvance($: any, archivo: string, args: string[]): Promise<{ ok: boolean; texto: string }> {
  const ruta = `${await $.session.cwd()}/.hlry/avance.txt`
  const mirar = $.clock.every(1000, () => void $.fs.read(ruta).then((va: string) => $.ui.status(`hlry: comprobando ${va}`)).catch(() => {}))
  try {
    return await nodo($, archivo, args)
  } finally {
    mirar.cancel()
    $.ui.status(undefined)
  }
}

// Un diálogo cerrado sin respuesta es un no, pero se dice que no hubo respuesta.
let sinRespuesta = false
export async function preguntar($: any, texto: string, opciones: string[]): Promise<string | null> {
  sinRespuesta = false
  try {
    return await $.ui.ask(texto, opciones)
  } catch (error) {
    sinRespuesta = true
    await anotar($, 'la pregunta se cerró o no se pudo mostrar', `${texto.length} caracteres: ${mensaje(error)}`)
    return null
  }
}
export const negado = (que: string) => (sinRespuesta ? `${que} La pregunta se cerró o no se pudo mostrar (/hlry registro).` : que)

export async function preguntaSi($: any, texto: string, si: string): Promise<boolean> {
  return (await preguntar($, texto, ['No', si])) === si
}
