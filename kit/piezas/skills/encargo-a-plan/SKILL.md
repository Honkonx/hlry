---
name: encargo-a-plan
description: Usar cuando la persona pase un encargo o un prompt y pida convertirlo en plan con casillas o en un goal, con frases como «pásalo a un plan», «hazlo con casillas», «mejora este prompt y ejecútalo», «conviértelo en un goal» o «mejora este goal».
---

# De un encargo a un plan o a un goal

Plan: se hace ahora, en esta sesión. Goal: horas de trabajo sin nadie mirando. Si no lo dijo, elige por el tamaño y dilo.

## 1. Mejorar el encargo
- Lee lo que ya hay (archivos, historial, lo hablado) antes de preguntar.
- Reescríbelo en pocas líneas: **objetivo**, **cómo se sabrá que está**, **qué no se toca**.
- Conserva todo lo que pidió, parte por parte. No añadas trabajo: las ideas de más van aparte, como propuestas.
- Lo que supongas lleva la palabra «supuesto». Pregunta solo si la duda cambia el resultado, y de una vez.

## 2. Escribirlo
En la carpeta de planes que el proyecto ya use (`docs/planes/`, `docs/goal/`…); si no tiene, `.hlry/encargos/`. Nombre por el tema.

```markdown
# Plan: título corto

Encargo (tal como llegó): …
Objetivo: … · No se toca: … · Supuestos: …

## Fase F1 — nombre
- [ ] F1.1 qué se entrega — se comprueba con `orden` o mirando tal cosa
```

Cada casilla es un resultado que se puede comprobar, no una actividad. Lo pequeño va en una sola fase.

## Si es un goal
El mismo plan, y además el texto del goal, guardado junto a él:

```
Objetivo: …
Termina cuando: condición medible, con la orden o la cosa que la demuestra a la vista.
No tocar: …
Tope: tantas horas o intentos.
Se para y avisa si: …
Plan: ruta del archivo; márcalo casilla a casilla.
```

Enséñalo listo para pegar tras `/goal`; lanzarlo es cosa de la persona. Si quiere que hlry lo encadene, vigile las comprobaciones o siga tras un corte, sigue con la skill `planificar` usando este plan (`hlry importar` lo lee).

## 3. Arrancar o esperar
- Si pidió hacerlo («y hazlo», «ejecútalo»): enseña el plan y empieza.
- Si solo pidió el plan, o no está claro: enséñalo y espera su sí.
- Borrar, publicar, gastar o tocar datos reales espera su sí en cualquier caso.

## 4. Ejecutar
Una casilla cada vez: hazla, compruébala y márcala `[x]` en el archivo en ese momento, con la evidencia al lado. La que quede a medias es `[~]`, con lo que falta. Si aparece trabajo nuevo, se anota en el plan antes de hacerlo. Al acabar, di qué quedó hecho, qué no y qué no pudiste comprobar.
