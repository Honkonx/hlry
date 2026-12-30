---
name: metodologia-de-desarrollo
description: Usar cuando no sabes qué método seguir para un trabajo de desarrollo o de calidad (depurar, revisar, decidir, documentar, planear o probar) y necesitas la skill adecuada para la situación, con frases como «por dónde empiezo», «qué método sigo», «esto falla y no sé por qué», «qué hago antes de subir».
---

# Metodología de desarrollo: qué skill usar según la situación

Índice corto: dice qué skill abrir según lo que pasa. No resuelve nada por sí mismo. Se lee al empezar un trabajo mediano o grande y cada vez que cambia la situación.

## Orden general

1. Leer el estado: la memoria del proyecto y lo último que quedó escrito.
2. Aclarar el pedido: qué se pide, cómo se comprueba que está hecho y qué queda fuera.
3. Si es grande, un plan con fases y casillas antes de tocar nada.
4. Elegir el método de la tabla y abrir su skill completa.
5. Verificar el efecto real antes de dar algo por terminado.
6. Documentar en el momento: hallazgos, decisiones y pendientes.

## Qué skill usar

| Situación | Skill |
|---|---|
| Algo falla y no se sabe por qué | depuracion-sistematica |
| Hay que revisar un cambio o un diseño antes de aceptarlo | revision-tecnica |
| Hay que elegir entre opciones con criterios | decidir-por-criterios-y-registrar |
| Hay que ordenar, corregir o archivar documentos | organizar-docs |
| Hay que recordar decisiones entre sesiones | memoria-del-proyecto |
| Se parte de una especificación clara | flujo-por-especificacion |
| Se escribe código con pruebas antes que la implementación | desarrollo-guiado-por-pruebas |
| Trabajo mediano o grande con varias fases | plan-con-casillas |
| Un sistema existe y no tiene especificación | extraer-especificacion |
| Decidir qué probar y si un cambio está para entregar | pruebas-y-qa |
| Escribir o seguir un informe de fallo | qa-bugs-y-triage |
| Preparar casos de prueba con datos y resultado esperado | qa-plan-y-casos |
| Probar una aplicación como lo haría una persona | qa-exploratorio-y-simulador |
| Antes de subir algo, o tras una filtración de secretos | seguridad-secretos |

## Reglas que mandan

- Lo no verificado se dice como no verificado: regla `verificar`.
- Lo inferido se separa de lo confirmado: regla `pedidos`.
- Cada fallo se anota con su dato exacto: regla `verificar`.
- "Listo" lo declara el usuario: regla `verificar`.

## Verificación

- Cada skill elegida se abrió y se aplicó; citarla sin abrirla no cuenta.
- Si la skill indicada no existe en el kit del proyecto, se dice y se trabaja con el mejor método verificable.

## Qué se ajusta por proyecto

- Qué skills del kit están activas en ese proyecto y cuáles se archivaron.
