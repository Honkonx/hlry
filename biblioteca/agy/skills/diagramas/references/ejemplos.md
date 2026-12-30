# Ejemplos de diagramas (datos ficticios)

Cada ejemplo responde una pregunta, incluye el camino de fallo y se puede pegar en un bloque `mermaid`. Los nombres de entidades, estados y servicios son inventados; no corresponden a ningún sistema real.

## 1. Reservas: decisión con ramas y fallo al guardar

Pregunta: ¿qué pasa cuando un cliente pide mesa?

```mermaid
flowchart TD
    A["Cliente pide mesa para N personas"] --> B{"¿Hay hueco en ese horario?"}
    B -->|Sí| C["Crear reserva en estado pendiente"]
    B -->|No| D["Ofrecer horario alternativo"]
    D --> E{"¿Acepta el cliente?"}
    E -->|Sí| C
    E -->|No| F["Cerrar sin reserva"]
    C -->|"Fallo al guardar"| J["Mostrar error; no bloquear la mesa"]
    C --> G{"¿Confirma en 15 minutos?"}
    G -->|Sí| H["Reserva confirmada"]
    G -->|No| I["Liberar mesa y avisar"]
```

Nota de lectura: no muestra la cancelación manual del restaurante, que es otro flujo.

## 2. Inventario: estados de un artículo

Pregunta: ¿qué transiciones son válidas para un artículo?

```mermaid
stateDiagram-v2
    [*] --> EnStock
    EnStock --> Reservado: reserva creada
    Reservado --> EnStock: reserva cancelada
    Reservado --> Vendido: pago confirmado
    EnStock --> Agotado: cantidad igual a cero
    Agotado --> EnStock: reposición recibida
    EnStock --> Descatalogado: decisión de catálogo
    Vendido --> [*]
    Descatalogado --> [*]
```

Nota de lectura: no muestra los precios ni los descuentos, que cambian el importe pero no el estado.

## 3. Biblioteca de libros: entidades y cardinalidad

Pregunta: ¿qué datos y relaciones guarda un préstamo?

```mermaid
erDiagram
    SOCIO ||--o{ PRESTAMO : "realiza"
    LIBRO ||--o{ PRESTAMO : "se presta en"
    SOCIO {
        int id PK
        string nombre
        date alta
    }
    LIBRO {
        int id PK
        string titulo
        string codigo_estante
    }
    PRESTAMO {
        int id PK
        int socio_id FK
        int libro_id FK
        date inicio
        date devolucion
    }
```

Nota de lectura: los tipos son los del modelo ficticio; en un proyecto real se toman del esquema con `archivo:línea`.

## 4. Recetas: secuencia con camino de fallo

Pregunta: ¿quién hace qué al escalar una receta?

```mermaid
sequenceDiagram
    participant U as Persona usuaria
    participant W as Pantalla de receta
    participant S as Servicio de recetas
    participant D as Base de datos
    U->>W: Escala la receta a 6 porciones
    W->>S: escalar(receta_id, 6)
    S->>D: leer ingredientes
    alt Receta encontrada
        D-->>S: lista de ingredientes
        S-->>W: cantidades ajustadas
        W-->>U: muestra las cantidades
    else Receta no existe
        D-->>S: sin resultados
        S-->>W: error NO_ENCONTRADA
        W-->>U: "Esta receta ya no está disponible"
    end
```

Nota de lectura: no muestra el tiempo de espera ni los reintentos; si existen en el código, se añaden como ramas y se citan `archivo:línea`.
