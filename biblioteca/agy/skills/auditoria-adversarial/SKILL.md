---
name: auditoria-adversarial
description: Usar cuando una conclusión, un diseño o un cambio ya se da por bueno y hay que intentar romperlo antes de aprobarlo, por ejemplo "a ver si esto aguanta", "busca fallos en este diseño", "intenta romper esta solución", "dime por qué no debería aprobarse", con contraejemplos reproducidos.
---

# Auditoría adversarial

Intenta refutar una afirmación concreta: busca el caso que la rompe, lo reproduce y lo registra. Quien audita debe ser distinto de quien diseñó o cambió la pieza, o declarar que no lo es. Un "resiste" significa solo que no apareció contraejemplo en los intentos listados.

## Pasos

1. Enuncia la afirmación exacta que se quiere romper. Ejemplo: "el cálculo de la multa es correcto para cualquier fecha de devolución".
2. Escribe qué resultado la refutaría: el contraejemplo concreto que bastaría para tumbarla.
3. Asigna la revisión a alguien que no hizo el trabajo. Si lo hace el mismo hilo, declara que la independencia es menor.
4. Busca contraejemplos sistemáticos: entradas límite (vacío, cero, negativo, valor muy grande, cambio de año, zona horaria), estados concurrentes (doble clic, dos usuarios a la vez), fallos externos (servicio caído, respuesta lenta) y usos no previstos.
5. Para cada contraejemplo plausible, intenta reproducirlo con un caso concreto y anota el resultado real.
6. Busca la premisa oculta: lo que la solución supone sin escribirlo, como orden de llegada, datos limpios o un solo proceso.
7. Clasifica cada intento: refutado (caso reproducido), debilitado (cumple solo bajo un supuesto) o resiste (no apareció contraejemplo).
8. Para "resiste", anota cuántos intentos se hicieron y cuáles no. Nunca escribas "es seguro".
9. Convierte el contraejemplo que más daño haría en una prueba permanente que falle si se reintroduce el defecto.

## Cuándo NO usar

- Cuando la pregunta es de opinión o de preferencia y no hay afirmación que probar.
- Como sustituto de las pruebas normales del cambio: es una pasada adicional.
- Para atacar sistemas ajenos o desarrollar exploits. Solo se busca fallo en lo propio o en lo autorizado.

## Excusas → realidad

| Excusa | Realidad |
|---|---|
| "Lo revisé y está bien" | ¿Qué casos se probaron? Si no hay lista, no hay revisión. |
| "Quien lo diseñó ya lo pensó todo" | El diseñador tiene los mismos puntos ciegos que el diseño. |
| "No encontré fallos, es seguro" | Se dice "resiste" con los intentos listados, no "seguro". |
| "Ese caso es muy raro" | Si la consecuencia es grave, se reproduce igual. La rareza decide la prioridad, no la existencia. |

## Errores comunes

- Probar solo los casos que el diseño ya contempla.
- Declarar refutado sin haber reproducido el caso.
- Olvidar los intentos que no dieron fallo al escribir el informe.
- Confundir "no pude reproducirlo" con "no existe".

## Verificación

- Cada refutación tiene el caso reproducido con su entrada y su salida real.
- La lista de intentos incluye también los que no dieron fallo.
- El revisor se declara independiente o no (regla `pedidos`).
- Lo que no se pudo probar figura como no verificado (regla `verificar`).

Ejemplo ilustrativo: un descuento por temporada en reservas se aplica si la estancia empieza en diciembre. Contraejemplo: una reserva del 30 de diciembre al 2 de enero. Se reproduce con datos ficticios y el descuento se aplica a dos noches de enero que no debían tenerlo. Resultado: refutado. La prueba del caso cruzado se guarda como permanente.

## Qué se ajusta por proyecto

- Qué afirmaciones son críticas en ese dominio (dinero, permisos, datos personales).
- Quién hace el papel de revisor independiente y cómo se declara (ver la regla de subagentes del proyecto).
- Dónde se guarda el registro de intentos (regla `verificar`).
- Qué contraejemplos se convierten en prueba permanente (regla `qa`).
