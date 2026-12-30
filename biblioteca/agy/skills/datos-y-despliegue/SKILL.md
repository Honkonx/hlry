---
name: datos-y-despliegue
description: Usar cuando haya que desplegar, migrar, respaldar, purgar o ejecutar algo contra un servidor o datos reales, o escribir un script que lo haga. Frases típicas, sube a producción, corre la migración, limpia la base de datos.
---

# Datos reales y despliegue

Contra datos de verdad no hay ensayo y error. Cada acción se autoriza por separado, en el momento.

## Antes de tocar nada
1. Di **qué** se va a ejecutar, **sobre qué** entorno y **cómo se deshace**.
2. Comprueba el entorno con algo que no se pueda confundir: nombre del servidor, de la base y cuántos registros hay.
3. Haz respaldo y **restáuralo en otro sitio**: un respaldo sin restaurar es una suposición.
4. Corre en seco y enseña cuántos elementos se verían afectados.
5. Pide el sí para esa acción concreta.

## Scripts que borran o cambian en masa
- Comprueban el entorno ellos mismos y se niegan si no es el esperado.
- Sin una bandera explícita solo simulan.
- Se pueden volver a ejecutar sin duplicar el daño.

## Después
Mira el dato, no la salida de la orden. Anota qué se hizo y cuándo. Si algo no cuadra, para antes de "arreglarlo" con otra orden sobre lo real.
