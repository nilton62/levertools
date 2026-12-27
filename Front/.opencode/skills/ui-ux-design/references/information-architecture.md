# Arquitectura de información

## Principio

La IA responde: ¿dónde está cada cosa y cómo se llama? Si el usuario tiene que aprender la estructura interna de la empresa, la IA falla.

## Pasos

1. Lista las tareas reales del usuario (verbos), no las áreas internas.
2. Agrupa tareas que se hacen juntas.
3. Nombra cada grupo con el vocabulario del usuario.
4. Define jerarquía de 2–3 niveles.
5. Valida con card sorting o tree testing.

## Sitemap

```text
Producto
├── Inicio / Resumen
├── Trabajo
│   ├── Proyectos
│   └── Tareas
├── Clientes
├── Reportes
└── Configuración
    ├── Perfil
    ├── Equipo
    └── Facturación
```

- Máximo 3 niveles visibles.
- Cada hoja debe tener una acción principal clara.
- Evita “Otros”, “Varios” o “Herramientas” como cajón de sastre.

## Agrupación

- Por tarea: “Crear factura”, “Cobrar”, “Conciliar”.
- Por objeto: “Proyectos”, “Clientes”.
- No por departamento interno si el usuario no piensa así.
- Máximo 7 ± 2 elementos por grupo.

## Etiquetado

- Usa el término del usuario, no el del código.
- Consistencia: el mismo concepto con el mismo nombre en toda la app.
- Evita abreviaturas no obvias y jerga en inglés si la app es en español.
- Los labels deben funcionar fuera de contexto (“Facturación”, no “Gestión”).

## URLs y deep links

- Cada vista clave con URL estable.
- Estructura legible: `/proyectos/:id/facturas`.
- Filtros y tabs importantes como query params.
- El botón “atrás” debe devolver al estado anterior esperado.

## Validación

- Card sorting abierto o cerrado con 5–10 usuarios.
- Tree testing: pedir encontrar una tarea y medir éxito/tiempo.
- Si > 30 % falla una tarea, revisa etiqueta o agrupación.

## Anti-patrones

- Organizar el menú como el organigrama de la empresa.
- Un solo nivel con 15 opciones.
- Nombres que solo entiende el equipo interno.
- Rutas que cambian al reordenar secciones.
