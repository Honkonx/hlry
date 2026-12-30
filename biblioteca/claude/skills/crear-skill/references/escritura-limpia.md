# Escritura limpia: una skill propia a partir de una necesidad

Se usa cuando la skill se va a publicar como propia y ya existe una de otro que cubre lo mismo, y también al crear skills, reglas o agentes desde cero (pasos 2 a 5). Reescribir o traducir leyendo la original no es esto.

Participan dos agentes distintos. Quien escribe nunca ve la original.

1. **Necesidad** (solo si hay original). Un agente la lee y anota en 2 o 3 líneas qué problema resuelve y cuándo se pide. Sin su estructura, sus pasos, sus ejemplos, sus cifras ni sus nombres de sección.
2. **Ficha.** Quien investiga parte de esa necesidad y consulta documentación oficial. Anota hechos con su URL, versión y fecha, y lo que no pudo confirmar. La ficha se guarda en la documentación del proyecto, no dentro de la skill.
3. **Escritura.** Con la necesidad y la ficha como único material. Pasos en el orden que dicten los hechos, ejemplos de un dominio propio, sin URLs, autor ni origen dentro.
4. **Comparación** (solo si hay original): `python scripts/comparar_con_original.py <nueva> <original>`. Si falla, se reescribe lo señalado sin abrir la original: se dan a quien escribe las frases repetidas, nada más.
5. **Ejemplos ejecutados.** Lo que se puede compilar o correr, se compila o se corre. Lo que no, no se publica como verificado; sin herramienta en el equipo, la skill se queda en espera.

6. **Revisión independiente.** Otro agente, sin ver la original, busca lo que compilar no detecta: ejemplos que contradicen el texto, comportamiento erróneo al ejecutar, afirmaciones sin respaldo en la ficha y casos de "Verificación" que el ejemplo no pasaría.

**Cuando varias originales se juntan en una, o se descarta alguna:** antes de la revisión final, un agente que sí puede leer las originales (y que no escribe) comprueba que no se perdieron capacidades ni límites éticos o de seguridad. Lo que falte y quepa en una necesidad corta vuelve al paso 1. Si hace falta detallarlo (pasos, listas, cifras), la skill queda marcada como **no publicable** hasta rehacerla: sirve para uso privado, pero ya heredó estructura de la original aunque el comparador no lo vea.

Límite: el método evita copiar el texto de un archivo; no garantiza originalidad, porque el modelo pudo ver material parecido en su entrenamiento. Coincidir en los hechos y en los nombres de una API es normal.
