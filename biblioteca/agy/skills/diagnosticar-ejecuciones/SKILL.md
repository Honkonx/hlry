---
name: diagnosticar-ejecuciones
description: Usar cuando un agente de IA terminó mal, tardó demasiado o hizo algo raro y hay que averiguar en qué paso se torció leyendo su registro. Frases típicas, por qué hizo eso, dónde se perdió, revisa la ejecución.
---

# Diagnosticar una ejecución

La respuesta está en el registro, no en preguntarle al agente por qué lo hizo: lo que conteste es otra suposición.

## Pasos
1. Fija el síntoma: qué se esperaba, qué pasó, en qué ejecución.
2. Busca el **primer** paso donde lo que hizo dejó de tener sentido. Lo posterior suele ser consecuencia.
3. En ese paso mira qué tenía delante: instrucciones, resultado de herramientas, contexto recortado.
4. Clasifica la causa: faltaba un dato, el dato era falso, la instrucción era ambigua, la herramienta falló en silencio o el modelo ignoró algo que sí tenía.
5. Cambia **una** cosa en ese punto y repite el mismo caso varias veces.

## Entrega
El paso exacto con su cita, la causa, lo que se cambió y cuántas repeticiones pasaron. Si no se puede reproducir, dilo y propone qué registrar la próxima vez.
