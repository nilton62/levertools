# Navegación intuitiva

## Capas

1. **Global**: sidebar o topbar; cambia de área.
2. **Local**: tabs/subnav dentro de un área.
3. **Contextual**: breadcrumbs, acciones de la entidad, volver.

El usuario debe saber siempre: dónde está, qué puede hacer y cómo volver.

## Elección de patrón

| Necesidad | Patrón |
| --- | --- |
| 5–7 áreas principales | Sidebar persistente |
| App simple o marketing | Topbar |
| Secciones hermanas de una entidad | Tabs |
| Jerarquía profunda | Breadcrumbs + sidebar |
| Catálogo grande | Búsqueda + filtros |
| Asistente paso a paso | Stepper |

## Reglas

- Máximo 7 ± 2 ítems por nivel; agrupa el resto.
- Estado activo visible con más de color: peso, indicador o fondo.
- No mezcles sidebar y tabs para el mismo nivel.
- La navegación primaria debe ser alcanzable en móvil (bottom bar o menú).
- “Atrás” predecible; no secuestres el historial.
- Deep links a tabs y filtros importantes.
- Búsqueda con resultados vacíos útiles.
- No escondas acciones críticas solo en menús contextuales.

## Wayfinding

- Título de página = label de navegación.
- Breadcrumbs solo si hay jerarquía real.
- Marca la sección actual en el menú.
- Mantén filtros y estado al volver si el usuario espera continuidad.

## Coste de decisión

- Menos opciones visibles = menos carga (Hick).
- Acciones frecuentes, grandes y cerca (Fitts).
- Agrupa acciones secundarias en un menú “⋯”, no todas como botones.

## Móvil

- Navegación principal abajo si hay 3–5 destinos.
- Evita hamburguesa para la navegación principal si hay pocos destinos.
- El patrón de adaptación (drawer, breakpoints, safe areas y targets) se define en `responsive-design`.

## Anti-patrones

- Menú que cambia de orden entre pantallas.
- Sidebar con 15 ítems sin agrupación.
- Tabs que en realidad son pasos de un flujo.
- Breadcrumbs que no reflejan la jerarquía.
- Estado activo solo por color.
