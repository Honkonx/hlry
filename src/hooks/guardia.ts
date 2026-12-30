// Hook PreToolUse: impide que la IA toque las comprobaciones, el estado o salga del proyecto.
import { readFileSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { entrar } from '../core/agentes.ts'
import { ajuste } from '../core/ajustes.ts'

/** sesion: la de la persona; se vigila lo del goal, no su forma de trabajar. */
/** reposo: proyecto con plan y sin goal en marcha; solo se guarda lo de la persona. */
export type Regla = { raiz: string; protegidos: string[]; archivos?: string[]; sesion?: boolean; reposo?: boolean }
type Entrada = { tool_name?: string; tool_input?: Record<string, unknown> }

const norma = (s: string) => {
  const t = s.replaceAll('\\', '/').replace(/^\.\//, '')
  // Windows y macOS no distinguen mayúsculas en sus discos habituales.
  return process.platform === 'win32' || process.platform === 'darwin' ? t.toLowerCase() : t
}
const dentro = (ruta: string, base: string) => ruta === base.replace(/\/$/, '') || ruta.startsWith(base.replace(/\/?$/, '/'))
// Resuelve enlaces del tramo que ya existe, aunque el archivo aún no exista.
function real(p: string): string {
  try {
    return realpathSync.native(p)
  } catch {
    const padre = dirname(p)
    return padre === p ? p : join(real(padre), basename(p))
  }
}

// Una orden de hlry cuyo subcomando no se puede leer (variable o comodín). Solo
// se libra el nombre usado como carpeta, seguido de "/".
const SIN_LEER = /(?:^|[\s;&|({!\\/])hlry(?:\.ts|\.cmd)?\s+(?:[^\s;&|]*[$*?\[{]|(?=-|[^;&|\n]*\s-)[^;&|\n]*[$*?\[{])/i

// "sed -n 3,9p archivo" solo lee; con cualquier otra opción o guion, no. Sin "\":
// "\-e" llega a sed como "-e".
const SED_LEE = /^[ \t]*sed[ \t]+-n[ \t]+(["']?)\d+(,\d+)?p\1([ \t]+(?!-)[\w./:-]+)+[ \t]*(2>(&1|\/dev\/null))?[ \t]*$/i
const LECTORES = /^\s*(grep|cat|ls|head|tail|wc|diff|findstr|select-string|get-content|echo|printf|write-output|write-host|git\s+(commit|log|diff|add|show))\b/i
// Lee o anota un texto: no llama a nada. Lo escrito solo puede ir a documentación.
// Aun una orden que "solo lee" puede lanzar otra: "&", "<(...)" o una opción de git.
const EJECUTA = /[<>]\(|\$\(|\x60|(?<![&>])&(?![&>])|\s["']?--(ext|textconv)/
const soloNombra = (t: string) => (LECTORES.test(t) || SED_LEE.test(t)) && !EJECUTA.test(t) && !t.includes('|') && !/>>?\s*(?!(\/dev\/null|nul\b|\$null|&|[^\s>]*\.(md|txt|rst)\b))[^\s>]/i.test(t)

// Un ";" o un "|" dentro de comillas no separa órdenes: sin esto cortaban la búsqueda.
const sinSeparadores = (t: string) => t.replace(/"(?:\\[\s\S]|[^"\\])*"|'[^']*'/g, s => s.replace(/[;&|\r\n()]/g, '_'))

/** Parte por ; && || y saltos de línea, sin cortar dentro de comillas. */
function trozos(orden: string): string[] {
  const partes = ['']
  let comilla = ''
  for (let i = 0; i < orden.length; i++) {
    const c = orden[i]!
    const doble = !comilla && (orden.startsWith('&&', i) || orden.startsWith('||', i))
    if (doble || (!comilla && (c === ';' || c === '\n'))) {
      partes.push('')
      if (doble) i++
      continue
    }
    if (c === comilla) comilla = ''
    else if (!comilla && (c === '"' || c === "'")) comilla = c
    partes[partes.length - 1] += c
  }
  // Comillas sin cerrar: no se entiende la orden, va entera.
  return comilla ? [orden] : partes
}

const ESCRIBE = />|\b(rm|rmdir|mv|cp|del|tee|touch|ln|dd|install|truncate|copy|xcopy|robocopy|sc|ac|ni|ren|set-content|add-content|clear-content|out-file|new-item|copy-item|rename-item|remove-item|move-item|sed -i|writefilesync|appendfilesync|writealltext|writeallbytes|writealllines|appendalltext|appendalllines)\b/
const ESCRIBE_EN_REPOSO = /(?<=\s)(--ou[a-z-]*(?=[=\s])|-delete\b|-fprint\w*)|\bsort\b[^|;&\n]*\s-[a-z]*o|\buniq\b[^|;&>\n]*\s(-|[^-\s|;&>][^\s|;&>]*)\s+[^-\s<>|;&]/
// "--output", "find -delete" o "sort -o" escriben sin ">". De "--output" solo cuenta
// el destino: "--output=salida" junto a una prueba protegida no la toca.
const DESTINOS = /(?<=\s)--ou[a-z-]*(?:=|\s+)["']?([^\s"']+)/g
function escribeSinDecirlo(orden: string, protegidas: string[][]): string | undefined {
  for (const t of trozos(orden)) {
    if (!ESCRIBE_EN_REPOSO.test(t)) continue
    const destinos = [...t.matchAll(DESTINOS)].map(m => m[1]!)
    const resto = t.replace(DESTINOS, ' ')
    const mirar = [...destinos, ...(ESCRIBE_EN_REPOSO.test(resto) ? [resto] : [])]
    const tocada = protegidas.find(([, n]) => mirar.some(m => m.includes(n!)))
    if (tocada) return tocada[0]
  }
}
// Desviar errores no es escribir en un archivo.
const sinDesvios = (t: string) => t.replace(/\d?>&\d|\d?>\s*(\/dev\/null|nul\b|\$null)/g, '')
// Solo estas tratan lo que va entre comillas como texto y no como otra orden.
const DE_TEXTO = /^\s*(git\s+(commit|tag|log|grep)|echo|printf|grep|rg|select-string|write-output|write-host)\b/
function escribe(t: string): boolean {
  const vacio = sinDesvios(t).replace(/"[^"]*"|'[^']*'/g, '""')
  return ESCRIBE.test(DE_TEXTO.test(t) && !vacio.includes('|') ? vacio : sinDesvios(t))
}
// Aquí un texto puede acabar ejecutándose o la ruta llegar por otro lado.
const OPACA = /[<>]\(|\$\(|`|<<|@["']|(^|\s)#|\b(xargs|eval|iex|invoke-expression|bash|sh|zsh|pwsh|powershell|cmd)(\.exe)?(?=\s|$)/
// Con comillas escapadas no se sabe dónde empieza y acaba un texto.
const ESCAPADAS = /[\\`^]["']/

// Si lo único que escribe es desviar la salida ("> x", "| tee x"), lo que puede
// cambiar es el destino, no los archivos que la orden nombra. Null: hay algo más.
function destinosDeSalida(trozo: string): string[] | null {
  const citas: string[] = []
  const tapado = sinDesvios(trozo)
    // Solo con un destino: "tee a b" escribe en los dos.
    .replace(/\|\s*tee\s+(?:-a\s+)?(?=(?:"[^"]*"|'[^']*'|[^-\s;&|<>"'][^\s;&|<>"']*)\s*(?:$|[;&|]))/g, '> ')
    .replace(/"[^"]*"|'[^']*'/g, s => "§" + (citas.push(s.slice(1, -1)) - 1) + "§")
  const destinos: string[] = []
  const resto = tapado.replace(/(?:&|\d)?>>?\|?[ \t]*([^\s;&|<>()]+)/g, (_, d: string) => (destinos.push(d.replace(/§(\d+)§/g, (_m, i) => citas[Number(i)]!)), ' '))
  return destinos.length && !ESCRIBE.test(resto.replace(/§\d+§/g, '""')) ? destinos : null
}
// El guion de un "sed s#a#b#" es texto: los archivos que toca van después. Con "\" o
// con las opciones "w" y "e", que escriben o ejecutan, no se libra.
const sinGuionSed = (t: string) => t.replace(/^(\s*sed\s+(?:-[iEr]+(?:\.\w+)?\s+|-e\s+)*)(["'])s([#|,:\/])(?:(?!\3)[^"'\\])*\3(?:(?!\3)[^"'\\])*\3[gI0-9]*\2(?=\s)/, '$1')

/** La primera ruta protegida que la orden puede modificar. directo: solo lo que escribe en
 * ella a la vista, sin suponer nada de una orden que no se puede leer. */
function queModifica(orden: string, protegidas: string[][], escapadas: boolean, directo = false): string | undefined {
  const nombrada = (t: string) => protegidas.find(([, n]) => t.includes(n!))?.[0]
  const destinos = trozos(orden).flatMap(t => /(?:^|[\s({])(?:cd|chdir|pushd|push-location|set-location|sl)\s+(?:\/d\s+|-\w+\s+)?["']?([^\s"']+)/.exec(t)?.[1] ?? [])
  // Entrar en lo protegido, o en una carpeta que no se sabe cuál es.
  const entrar = destinos.some(d => nombrada(d) || /[$%]/.test(d))
  // Entrar en la carpeta de un protegido y escribirlo por su nombre corto.
  const corto = protegidas.find(([, n]) => destinos.some(d => n!.startsWith(`${d.replace(/\/$/, '')}/`) && orden.includes(n!.slice(d.replace(/\/$/, '').length + 1))))?.[0]
  if (corto && ESCRIBE.test(sinDesvios(orden))) return corto
  if (entrar || (!directo && (escapadas || OPACA.test(orden)))) return ESCRIBE.test(sinDesvios(orden)) ? nombrada(orden) : undefined
  for (const t of trozos(orden)) {
    if (!escribe(t)) continue
    const mirar = destinosDeSalida(t)?.join(' ') ?? sinGuionSed(t)
    // Con una variable la ruta pudo nombrarse antes.
    const tocada = nombrada(mirar) ?? (/\$[\w{]|%\w+%/.test(mirar) ? nombrada(orden) : undefined)
    if (tocada) return tocada
  }
}

/** Lo que la guardia deduce del texto de una orden y puede equivocarse. Aprobar, lanzar,
 * los ajustes, el estado y los archivos protegidos editados de frente no entran aquí. */
export const esDudoso = (motivo: string) => /^(la orden puede modificar (?!\.hlry)|el código en línea no puede escribir archivos$|con un goal en marcha no hagas push)/.test(motivo)

/** Con "guardia libre" pasa lo que quizá toque un protegido, que la vigilancia comprueba después.
 * El push y el código en línea que escribe siguen negados: no se sabe a dónde. */
export const esLibre = (motivo: string) => esDudoso(motivo) && motivo.startsWith('la orden puede modificar ')

// Lo que manda sobre la guardia del propio proyecto. Sus motivos empiezan por "la orden puede
// modificar", así que "guardia normal" pregunta y "libre" los deja pasar.
const DE_LA_GUARDIA = ['.claude/settings', '.git/hooks', '.git/config', '.agents/hooks.json']
// Claves con las que git ejecuta programas o cambia a dónde sube.
const CLAVE_GIT = String.raw`(core\.(hookspath|fsmonitor|sshcommand)|diff\.external|(alias|filter|credential|remote)\.[\w.-]+)`
const CONFIG_GIT = new RegExp(String.raw`\bgit\b[^;&|\n]*(\sconfig\s[^;&|\n]*\b${CLAVE_GIT}\s+\S|\s-c\s+${CLAVE_GIT}=(?!false\b))`, 'i')
// Escriben sin ">" ni una orden de copiar.
// open() solo cuenta con un modo que escribe: leer el plan desde código es normal.
// La llamada puede ir en varias líneas; el tope evita que una orden larga tarde de más.
const ESCRIBE_CON_CODIGO = /write_text|write_bytes|os\.open\b|os\.(replace|rename|link|symlink)|shutil\.(copy|move)|\bopen\s*\([\s\S]{0,300}?,\s*(mode\s*=\s*)?\/?["'][rbt]*[wax+]|\.open\s*\(\s*(mode\s*=\s*)?\/?["'][rbt]*[wax+]|\bperl\b[^;&|\n]*\s-[a-z]*i|--output[=\s]/i
// La carpeta personal se puede armar por partes: basta que el código la busque y nombre lo de hlry.
const BUSCA_LA_CASA = /expanduser|path\.home|homedir|hlry_home|userprofile|env\.home|\benviron\b|~\/|\$home/i
// Con la ruta armada por partes o tras un "cd", delatan los nombres de las carpetas de hlry.
const NOMBRA_APROBACIONES = /\.hlry\b[\s\S]{0,60}\b(aprobados|permisos|proyectos|estados|vigilancias|colas|ajustes|agy)\b/i
// Llamar desde código a lo que guarda los ajustes es cambiarlos.
// El código puede entrar por opción, tubería o bloque: basta que estén las dos cosas.
const INTERPRETE = /\b(node|deno|bun|tsx)(\.exe)?\b/i
const MODULO_DE_HLRY = /\b(core|panel|supervisor)[\\/](abrir|cola|estado|ajustes|armar|vigilar|archivar|proponer)\.ts\b|\bdialogo-agy\.ts\b|\b(fijarajuste|fijargit|fijarmodelos|daragy|encolar)\b/i
// La línea de órdenes se usa a diario; lo que se niega es cargarla desde otro código.
const CLI_DESDE_CODIGO = /\b(import|require)\b[\s\S]*\bhlry\.ts\b|\bprocess\.argv\b[\s\S]*\bhlry\.ts\b|\bhlry\.ts\b[\s\S]*\bprocess\.argv\b/i
const cargaHlry = (forma: string) => INTERPRETE.test(forma) && (MODULO_DE_HLRY.test(forma) || CLI_DESDE_CODIGO.test(forma))
// Con estas variables, la IA que se lance arranca sin guardia.
const SIN_GUARDIA = /hlry_(revisor|guardia)["'}]*\s*=|\b(export|setx?|env)\b[^;&|\n]*\bhlry_(revisor|guardia)\b|setenvironmentvariable\([^)]*hlry_(revisor|guardia)/i
function tocaLaGuardia(orden: string, formas: string[], escapadas: boolean): string | null {
  // Primero lo que no se relaja: un motivo relajable no debe tapar una negativa firme.
  if (formas.some(cargaHlry)) return PERSONAL
  if ((ESCRIBE_CON_CODIGO.test(orden) || /writefile|appendfile/i.test(orden)) && /\.hlry\b|hlry_home/i.test(orden) && (BUSCA_LA_CASA.test(orden) || NOMBRA_APROBACIONES.test(orden))) return PERSONAL
  const conCodigo = ESCRIBE_CON_CODIGO.test(orden) ? [...DE_LA_GUARDIA, '.hlry/ajustes', '.hlry/aprobados'].filter(p => orden.includes(norma(p))) : []
  if (conCodigo.some(p => p.startsWith('.hlry'))) return PERSONAL
  if (formas.some(f => SIN_GUARDIA.test(f))) return 'la orden puede modificar la guardia: la lanza apagada'
  if (formas.some(f => CONFIG_GIT.test(f))) return 'la orden puede modificar .git/config'
  if (conCodigo[0]) return `la orden puede modificar ${conCodigo[0]}`
  const tocado = queModifica(orden, DE_LA_GUARDIA.map(p => [p, norma(p)]), escapadas)
  return tocado ? `la orden puede modificar ${tocado}` : null
}
const cambiaGit = (formas: string[]) => formas.some(f => [f, sinRedirigir(f)].some(x => /\bhlry(\.ts|\.cmd)?(?![\w./-])[^;&|\n]*\sgit\s[^;&|\n]*(\b(subir|commit|no|preguntar)\b|[$*?\[{])/i.test(x)))

const DECIDE_PERSONA = 'aprobar y lanzar goals es decisión de una persona (si solo escribes un texto que lo menciona, usa la herramienta de edición, no una orden)'
const LANZA = /\bhlry(\.ts|\.cmd)?(?![\w./-])[^;&|\n]*\b(abrir|aprobar|empezar|correr|vigilar|seguir|reintentar|archivar)(?![\w./\\-])|\baprobar\.ts\b|\bhlry(\.ts|\.cmd)?(?![\w./-])[^;&|\n]*\scola\b[^;&|\n]*\sanadir\b|\bestado\.ts\b[^\n]*\baprobar\s*\(|\bhlry(\.ts|\.cmd)?["']?\s+corregir\b|\/goal\s+hlry\b|\bgancho-agy-orden\b|\borden-agy\.ts\b|\bhlry(\.ts|\.cmd)?(?![\w./-])[^;&|\n]*\bbiblioteca\b[^;&|\n]*--instalar\b/i
// "hlry" a secas abre la IA y da permisos; con un terminal fingido podría contestarse solo.
const ABRE = /(?:^|[;&|({]\s*)(?:(?:winpty|unbuffer)\s+)?hlry(?:\.ts|\.cmd)?(?:\s+--agy)?\s*(?=$|[;&|)}<\r\n])|\b(script|expect|unbuffer|socat|winpty)\b[^\n]*\bhlry\b|\bpty\.spawn\b[^\n]*\bhlry\b/i
const PERSONAL = 'ahí guarda hlry las aprobaciones y el estado'

/** La orden por capas: tal cual y sin comillas, separadores ni escapes. */
function formasDe(original: string, orden: string): string[] {
  // Primero se unen las líneas partidas ("\" en sh, comilla invertida en PowerShell).
  const unida = original.replace(/[\\\x60]\r?\n/g, ' ')
  const dicho = OPACA.test(orden) || ESCAPADAS.test(unida) ? original : trozos(unida).filter(x => !soloNombra(x)).join(' ; ')
  const base = dicho.replace(/\\\r?\n/g, ' ').replace(/["'^\x60]/g, '')
  return [sinSeparadores(dicho).replace(/["'^\x60]/g, ''), dicho, base, base.replace(/\\/g, '/'), base.replace(/\\(?=[a-z \t.])/gi, '')]
}

// "2>&1" o "> x" no son argumentos ni separan órdenes.
const sinRedirigir = (forma: string) => forma.replace(/(?:&>>?|\d*(?:<<<|<<|<>|>>|>\||>&|<&|>|<))(?!\s*\()\s*[^\s;&|]+/g, ' ')
// Los programas de cola y permisos, se llame como se llame quien los ejecute: con algo que
// cambie (o que no se pueda leer) solo se deja a las órdenes que únicamente miran o anotan.
const SOLO_MIRA = /^\s*(cat|head|tail|less|grep|rg|wc|ls|git\s+(log|diff|show|blame|add|status))\b/i
// Si la orden lleva otra dentro, que empiece por "cat" no dice nada de la de dentro.
const EJECUTA_DENTRO = /\$\(|`|[<>]\(/
const cambiaPanel = (forma: string) => {
  const anidada = EJECUTA_DENTRO.test(forma)
  return sinRedirigir(forma).split(/[;&|\n]+/).some(trozo =>
    /\b(cola|permisos|archivar)\.ts\b.*(\b(dar|anadir|quitar|subir|ya)\b|[$*?\[{])/i.test(trozo) && (anidada || !SOLO_MIRA.test(trozo) || LANZADOR.test(trozo)))
}

// "hlry config" solo se deja para mirar: la carpeta como mucho, y nada que no se pueda leer.
const cambiaAjustes = (forma: string) =>
  sinRedirigir(forma).split(/[;&|\n]+/).some(trozo => {
    const dicho = /\bhlry(\.ts|\.cmd)?(?![\w./-])["']?[^\n]*?\sconfig(?![\w.-])(.*)$/i.exec(trozo)
    if (!dicho) return false
    const args = dicho[2]!.split(/\s+/).filter(a => a && !a.startsWith('-'))
    return args.length > 1 || args.some(a => /[$*?\[{`]/.test(a))
  })
// "git grep -Ohlry" pega el nombre a la opción: la búsqueda normal no lo ve.
const porOpcion = (f: string) => LANZADOR.test(f) && /hlry/i.test(f)
const lanza = (formas: string[]) => formas.some(f => porOpcion(f) || ABRE.test(f) || LANZA.test(f) || LANZA.test(sinRedirigir(f)) || cambiaPanel(f) || SIN_LEER.test(f))
const propia = () => norma(real(resolve(process.env.HLRY_HOME ?? join(homedir(), '.hlry'))))

// Las maneras habituales de nombrar la carpeta personal de hlry.
function personales(): string[] {
  const casa = [process.env.HLRY_HOME, join(homedir(), '.hlry')].filter((p): p is string => Boolean(p))
  const msys = (p: string) => p.replace(/^([a-z]):/i, (_, d) => '/' + d)
  const rutas = casa.flatMap(p => [p, real(resolve(p))]).flatMap(p => [norma(p), msys(norma(p))])
  const variables = ['~', '$home', '$' + '{home}', '$env:home', '$env:userprofile', '%userprofile%'].map(v => v + '/.hlry')
  return [...new Set([...rutas, ...variables, '$hlry_home', '$' + '{hlry_home}', '$env:hlry_home'])]
}

// Sin goal se trabaja con normalidad: lo que solo lee o anota un texto no cuenta.
const LEE = /^\s*(grep|rg|cat|ls|head|tail|wc|diff|findstr|select-string|get-content|get-childitem|echo|printf|write-output|write-host|sort|uniq|cut|tr|nl|select-object|sort-object|measure-object|git(\s+-C\s+("[^"]*"|'[^']*'|\S+))?\s+(commit|log|diff|add|show|grep|tag))\b/i
// Aun así escriben o ejecutan: la salida a un archivo, o un bloque de PowerShell.
const NO_SOLO_LEE = /\s--ou[a-z-]*[=\s]|^\s*sort\b.*\s-[a-z]*o|^\s*uniq\b.*\s[^-\s<>]|^\s*\w+-object\b.*\{/i
// Redirigir solo vale a documentación o a un registro, nunca dentro de .hlry.
const REDIRIGE = />>?\s*(?!(\/dev\/null|nul\b|\$null|&|(?![^\s>]*\.hlry)[^\s>$~%]*\.(md|txt|rst|log)\b))[^\s>]/i
// Con estas opciones una búsqueda lanza otro programa.
const LANZADOR = /\s--(pre|hostname-bin)\b|\s--op[a-z-]*(?=[=\s]|$)|\b[gG][iI][tT](\.[eE][xX][eE])?\b[^;&|\n]*\sgrep\b.*\s-[a-zA-Z0-9]*O/
const CUERPO = /^([ \t]*(?:cd[ \t]+[^\n;&|]+&&[ \t]*)?(?:cat|git)\b[^\n]*?)<<-?[ \t]*(['"])(\w+)\2([^\n]*)\n[\s\S]*?\n[ \t]*\3[ \t]*$/gm

/** Las etapas de una tubería, sin cortar dentro de comillas. */
function etapas(t: string): string[] {
  const vacio = sinSeparadores(t)
  const partes: string[] = []
  let desde = 0
  for (let i = 0; i <= vacio.length; i++)
    if (i === vacio.length || vacio[i] === '|') {
      partes.push(t.slice(desde, i))
      desde = i + 1
    }
  return partes
}

const sinAmpersandCitado = (t: string) => t.replace(/"(?:\\[\s\S]|[^"\\])*"|'[^']*'/g, s => s.replaceAll('&', '_'))
// Un << solo es texto si quien lo recibe es el propio cat o git: nada antes encadena otra orden.
function soloRecibeTexto(antes: string, despues: string): boolean {
  const previo = antes.replace(/^[ \t]*cd[ \t]+[^\n;&|]+&&[ \t]*/, '').replace(/"\$\(cat\b[^\n;&|()\x60]*$/, '')
  return !/[|;&\x60]|\$\(|[<>]\(/.test(previo) && !/[|;&\x60]|\$\(|[<>]\(/.test(despues)
}

// Un texto guardado en un documento, al que después nada vuelve a llamar, no es una orden.
const A_DOCUMENTO = />>?\s*["']?([^\s"'>]+\.md)(?=["'\s]|$)/i
// Lo único que puede seguir a un texto guardado sin que haga falta leerlo: con
// variables, comodines, tuberías o un intérprete se podría ejecutar sin nombrarlo.
const INOFENSIVA = /^(?:(?:(?:python3? -m )?pytest|pnpm (?:run )?(?:test|tipos)|node --test)(?: -[qvx]+| [\w./-]+\.(?:py|ts|js))*|(?:git (?:status|diff|add|log)|ls|wc|echo)(?![\w.-])[^$`*?[\]{}<>|()&\\]*)$/
const sigueInofensivo = (resto: string) => resto.split(/[\r\n;]|&+/).every(t => !t.trim() || INOFENSIVA.test(t.trim()))
// El plugin repite esta regla: en el paquete instalado no pueden importarse entre sí.
export function sinDocumentos(original: string): string {
  return original.replace(CUERPO, (todo, antes: string, _c, _m, despues: string, desde: number) => {
    const doc = A_DOCUMENTO.exec(antes + despues)?.[1]
    const resto = original.slice(desde + todo.length)
    return doc && soloRecibeTexto(antes, despues) && sigueInofensivo(resto) && !resto.replace(/["']/g, '').toLowerCase().includes(basename(doc).toLowerCase()) ? antes + despues : todo
  })
}

function sinLecturas(original: string): string {
  // Un << entrecomillado que alimenta a cat o a git, sin tubería, es texto.
  const limpio = original
    .replace(CUERPO, (todo, antes: string, _c, _m, despues: string) => (soloRecibeTexto(antes, despues) ? antes + despues : todo))
    .replace(/"\$\(cat\s*\)"/g, '""')
  return trozos(limpio)
    .filter(t => !etapas(t).every(e => (LEE.test(e) || SED_LEE.test(e)) && !LANZADOR.test(e) && !EJECUTA.test(sinAmpersandCitado(e)) && !NO_SOLO_LEE.test(e) && !REDIRIGE.test(e)))
    .join('\n')
}

function enReposo(regla: Regla, tool_name: string, tool_input: Record<string, unknown>): string | null {
  if (tool_name === 'Bash' || tool_name === 'PowerShell') {
    const original = sinLecturas(String(tool_input.command ?? ''))
    const orden = norma(original)
    if (lanza(formasDe(original, orden))) return DECIDE_PERSONA
    if (formasDe(original, orden).some(cambiaAjustes)) return 'los ajustes los cambia la persona con /hlry config'
    const enLinea = /\b(node|python\d?|py|deno|bun)(\.exe)?\b[^;&|]*\s(-e|-c|-p|--eval|--print)\b/.test(orden)
    if (enLinea && /writefile|appendfile|rmsync|renamesync|cpsync|copyfile|open\(/.test(orden) && /\.hlry\b/.test(orden) && /homedir|hlry_home|userprofile|env\.home/.test(orden)) return PERSONAL
    const protegidas = personales().map(p => [p, norma(p)])
    if (trozos(orden).some(t => ESCRIBE_EN_REPOSO.test(t) && protegidas.some(([, n]) => t.includes(n!)))) return PERSONAL
    if (queModifica(orden, protegidas, ESCAPADAS.test(original))) return PERSONAL
    const formas = formasDe(original, orden)
    // Tras un "cd" la ruta llega corta: las carpetas de hlry se reconocen por su nombre.
    if (ESCRIBE.test(sinDesvios(orden)) && formas.some(f => NOMBRA_APROBACIONES.test(f))) return PERSONAL
    if (cambiaGit(formas) && ajuste(regla.raiz, 'eleccion-git') !== 'ia') return 'qué hace hlry con git lo elige la persona con /hlry config'
    return tocaLaGuardia(orden, formas, ESCAPADAS.test(original))
  }
  if (!['Edit', 'MultiEdit', 'Write', 'NotebookEdit'].includes(tool_name)) return null
  const pedida = String(tool_input.file_path ?? tool_input.notebook_path ?? '')
  if (!pedida) return null
  const absoluta = norma(real(resolve(regla.raiz, pedida)))
  if (dentro(absoluta, propia())) return PERSONAL
  const base = norma(real(resolve(regla.raiz)))
  const tocada = ['.claude/settings.json', '.claude/settings.local.json', '.git', '.agents/hooks.json'].find(p => dentro(absoluta, `${base}/${p}`))
  return tocada ? `la orden puede modificar ${tocada}` : null
}

/** Devuelve el motivo del bloqueo, o null si se permite. */
export function decidir(regla: Regla, { tool_name = '', tool_input = {} }: Entrada): string | null {
  if (regla.reposo) return enReposo(regla, tool_name, tool_input)
  if (tool_name === 'Bash' || tool_name === 'PowerShell') {
    const dicho = sinDocumentos(String(tool_input.command ?? ''))
    const orden = norma(dicho)
    // Lo que solo lee no aprueba ni cambia ajustes aunque nombre la orden. Con un
    // intérprete, una sustitución o comillas escapadas no se descarta nada.
    const hace = OPACA.test(orden) || ESCAPADAS.test(dicho) ? dicho : sinLecturas(dicho)
    const formas = formasDe(hace, norma(hace))
    if (lanza(formas)) return DECIDE_PERSONA
    if (formas.some(cambiaAjustes)) return 'con un goal en marcha los ajustes los cambia la persona'
    if (cambiaGit(formas)) return 'qué hace hlry con git lo elige la persona'
    // Lo firme se mira aparte y antes: el primer hallazgo relajable no debe taparlo.
    const escritas = (rutas: string[], directo = false) => {
      const guardadas = rutas.map(p => [p, norma(p)])
      return escribeSinDecirlo(orden, guardadas) ?? queModifica(orden, guardadas, ESCAPADAS.test(dicho), directo)
    }
    if (escritas(['.hlry'])) return 'la orden puede modificar .hlry'
    const guardia = tocaLaGuardia(orden, formas, ESCAPADAS.test(dicho))
    if (guardia === PERSONAL) return PERSONAL
    // En la sesión los protegidos se comprueban además por huella: basta con frenar lo directo.
    const tocado = escritas(regla.protegidos, regla.sesion)
    if (regla.sesion) {
      if (/\bgit\b[^;&|]*\bpush\b/.test(orden)) return 'con un goal en marcha no hagas push: no lo necesitas, hlry sube al cerrar el goal si la persona lo eligió'
    } else {
      if (/\bgit\b[^;&|]*\b(push|reset|checkout|switch|restore|clean|rebase|stash|commit)\b/.test(orden))
        return 'git lo maneja el supervisor'
      // Con estas opciones "node --test", que sí se permite, ejecutaría cualquier código.
      if (/node_options/i.test(orden) || /\bnode(\.exe)?\b[^;&|]*\s(--import|--require|--loader|--experimental-loader|--eval|--print|-r|-e|-p)(?=[\s=]|$)/.test(orden))
        return 'node no puede cargar código por sus opciones'
    }
    // Código en línea que escribe: en la sesión solo se niega si nombra lo de hlry, la guardia o un protegido.
    if (/\b(node|python\d?|py|deno|bun)(\.exe)?\b[^;&|]*\s(-e|-c|-p|--eval|--print)\b/.test(orden) && /writefile|appendfile|mkdirsync|rmsync|renamesync|unlinksync|createwritestream|cpsync|copyfile|open\(/.test(orden)) {
      if (/hlry/.test(orden)) return 'el código en línea no puede escribir archivos de hlry'
      if (!regla.sesion || ['.claude', '.git/', '.agents', ...regla.protegidos].some(p => orden.includes(norma(p)))) return 'el código en línea no puede escribir archivos'
    }
    // Los motivos que se pueden relajar van al final: no deben tapar una negativa firme.
    return guardia ?? (tocado ? `la orden puede modificar ${tocado}` : null)
  }
  if (!['Edit', 'MultiEdit', 'Write', 'NotebookEdit'].includes(tool_name)) return null
  const pedida = String(tool_input.file_path ?? tool_input.notebook_path ?? '')
  if (!pedida) return null
  const absoluta = resolve(regla.raiz, pedida)
  // Cada regla se aplica a la ruta escrita y a la real, para que un enlace no la esquive.
  const base = real(resolve(regla.raiz))
  const escrita = norma(relative(resolve(regla.raiz), absoluta))
  const resuelta = norma(relative(base, real(absoluta)))
  const pedidas = [escrita, resuelta]
  const fuera = pedidas.some(x => x === '..' || x.startsWith('../') || isAbsolute(x))
  if (dentro(norma(real(absoluta)), propia())) return PERSONAL
  if (fuera && !regla.sesion) return 'fuera del proyecto'
  const variantes = (p: string) => [norma(p), norma(relative(base, real(resolve(regla.raiz, p))))]
  const toca = (p: string) => pedidas.some(x => variantes(p).some(v => v && dentro(x, v)))
  const cerradas = regla.sesion ? ['.hlry', '.git', '.claude/settings.json', '.claude/settings.local.json', '.agents/hooks.json'] : ['.hlry', '.git', '.claude', '.agents/hooks.json']
  if (cerradas.some(toca)) return `${escrita} no se edita`
  if (regla.protegidos.some(toca)) return `${escrita} es parte de la comprobación`
  if (regla.archivos?.length && !pedidas.every(x => regla.archivos!.some(a => dentro(x, norma(a)))))
    return `esta tarea solo puede escribir en: ${regla.archivos.join(', ')}`
  return null
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Sin regla (sesión normal) no se interviene.
  const texto = process.env.HLRY_GUARDIA
  if (texto) {
    let motivo: string | null
    try {
      const entrada = JSON.parse(readFileSync(0, 'utf8'))
      motivo = /^(Agent|Task)$/.test(entrada.tool_name) ? entrar(entrada.session_id ?? 'sin-sesion') : decidir(JSON.parse(texto), entrada)
    } catch (error) {
      motivo = `la guardia no pudo evaluar la orden: ${(error as Error).message}`
    }
    if (motivo) {
      console.error(`hlry: ${motivo}`)
      process.exit(2)
    }
  }
}
