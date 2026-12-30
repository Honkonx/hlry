// La forma de las piezas: una carpeta por skill, enlaces vivos a un nivel y nombres que existen.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { test } from 'node:test'
import { BIBLIOTECA } from '../src/core/biblioteca.ts'
import { listar } from '../src/core/instalar.ts'

const leer = (ruta: string) => readFileSync(ruta, 'utf8').replaceAll('\r\n', '\n')
const HERRAMIENTAS = ['claude', 'agy']
const skills = readdirSync(join(BIBLIOTECA, 'claude', 'skills'))
const raices = HERRAMIENTAS.map(h => join(BIBLIOTECA, h, 'skills'))
/** Cada skill en cada herramienta: [nombre, carpeta]. */
const carpetasDeSkill = raices.flatMap(r => skills.map(s => [s, join(r, s)] as const))
const textos = () => [...reglas, ...carpetasDeSkill.flatMap(([, d]) => listar(d).filter(a => a.endsWith('.md')).map(a => join(d, a)))]
const reglas = ['base', 'opcionales'].flatMap(g => readdirSync(join(BIBLIOTECA, 'rules', g)).map(f => join(BIBLIOTECA, 'rules', g, f)))

test('las dos herramientas tienen las mismas skills', () => {
  assert.deepEqual(readdirSync(raices[1]!), skills)
})

test('cada skill es una carpeta con su SKILL.md y, si hacen falta, referencias, scripts o assets', () => {
  for (const [s, dir] of carpetasDeSkill) {
    const texto = leer(join(dir, 'SKILL.md'))
    const cabecera = /^---\nname: (\S+)\ndescription: (.+)\n---\n/.exec(texto)
    assert.ok(cabecera, `${s}: cabecera`)
    assert.equal(cabecera[1], s)
    assert.ok(cabecera[2]!.length >= 80 && cabecera[2]!.length <= 320, `${s}: descripción de ${cabecera[2]!.length}`)
    assert.ok(!/[<>]|: | #/.test(cabecera[2]!), `${s}: la descripción no es YAML válido sin comillas, o lleva < >`)
    assert.ok(texto.split('\n').length <= 500, `${s}: SKILL.md largo`)
    for (const archivo of listar(dir))
      assert.match(archivo, /^(SKILL\.md|(references|scripts|assets)\/[^/]+)$/, `${s}: ${archivo}`)
  }
})

test('cada archivo de una skill se nombra en su SKILL.md', () => {
  for (const [s, dir] of carpetasDeSkill) {
    const texto = leer(join(dir, 'SKILL.md'))
    for (const archivo of listar(dir).filter(a => a !== 'SKILL.md'))
      assert.ok(texto.includes(archivo), `${s}: SKILL.md no nombra ${archivo}`)
  }
})

test('no quedan enlaces muertos en skills ni en reglas', () => {
  const archivos = textos()
  for (const ruta of archivos) {
    const texto = leer(ruta).replace(/```[\s\S]*?```/g, '')
    assert.doesNotMatch(texto, /\[\[[a-z0-9-]+\]\]/, ruta)
    for (const [, destino] of texto.matchAll(/\]\(([^)#<:]+\.(?:md|py|json))\)/g))
      assert.ok(existsSync(join(dirname(ruta), destino!)), `${ruta}: ${destino}`)
  }
  // Las rutas escritas entre comillas inversas cuentan desde la carpeta de la skill.
  for (const [s, dir] of carpetasDeSkill)
    for (const a of listar(dir).filter(a => a.endsWith('.md')))
      for (const [, destino] of leer(join(dir, a)).matchAll(/`((?:references|scripts|assets)\/[\w.-]+\.\w+)`/g))
        assert.ok(existsSync(join(dir, destino!)), `${s}/${a}: ${destino}`)
})

test('toda skill o regla que otra pieza nombra existe', () => {
  const ids = reglas.map(r => basename(r, '.md'))
  const archivos = textos()
  for (const ruta of archivos)
    for (const [, nombre] of leer(ruta).matchAll(/\b[Ss]kill `([a-z0-9-]+)`/g))
      assert.ok(skills.includes(nombre!), `${ruta}: skill ${nombre}`)
  for (const ruta of archivos)
    for (const [, nombre] of leer(ruta).matchAll(/\b[Rr]egla `([a-z0-9-]+)`/g))
      assert.ok(ids.includes(nombre!), `${ruta}: regla ${nombre}`)
})

test('reglas y skills no dan por instalado un agente, una orden o un modelo', () => {
  const archivos = textos()
  for (const ruta of archivos) {
    const texto = leer(ruta)
    assert.doesNotMatch(texto, /\b[Aa]gentes? `[a-z-]+`|`\/(plan|cerrar|retomar)`|claude-haiku/, ruta)
  }
})

test('los agentes están en las dos herramientas y solo nombran reglas y skills que existen', () => {
  const ids = reglas.map(r => basename(r, '.md'))
  const carpetas = HERRAMIENTAS.map(h => join(BIBLIOTECA, h, 'agents'))
  assert.deepEqual(readdirSync(carpetas[0]!), readdirSync(carpetas[1]!))
  for (const carpeta of carpetas)
    for (const f of readdirSync(carpeta)) {
      const texto = leer(join(carpeta, f))
      assert.ok(texto.includes(`\nname: ${basename(f, '.md')}\n`), f)
      assert.doesNotMatch(texto, /\[\[[a-z0-9-]+\]\]/, f)
      for (const [, nombre] of texto.matchAll(/\b[Rr]egla `([a-z0-9-]+)`/g)) assert.ok(ids.includes(nombre!), `${f}: regla ${nombre}`)
      for (const [, nombre] of texto.matchAll(/\b[Ss]kill `([a-z0-9-]+)`/g)) assert.ok(skills.includes(nombre!), `${f}: skill ${nombre}`)
    }
})
