---
name: gastar-menos-contexto
description: Usar cuando las sesiones se llenan pronto, cuestan demasiado o la IA olvida cosas, y hay que reducir lo que se carga sin quitar protecciones. Frases típicas, gasta muchos tokens, el contexto se llena, cada vez responde peor.
---

# Gastar menos contexto

Primero se mide. Lo que pesa casi nunca es lo que uno cree.

## Medir
Separa lo que entra **siempre** (instrucciones, reglas, descripciones de skills y herramientas) de lo que entra **al usarse**. Cuenta los bytes de lo primero.

## Recortar, en este orden
1. Reglas y conectores que este proyecto no usa.
2. Texto repetido entre instrucciones y reglas.
3. Detalle que puede vivir en una skill y leerse solo cuando haga falta.
4. Salidas largas: filtra la orden en vez de volcarlo todo.
5. Búsquedas amplias: que las haga un ayudante y devuelva la conclusión.

## Lo que no se recorta
Las prohibiciones sobre secretos, borrados, publicación y datos reales. Ahorrar quitando una protección sale caro.

## Comprobar
Vuelve a medir y repite una tarea que ya hacías: mismo resultado con menos.
