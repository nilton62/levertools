# Funnels

- **Ruta**: `/funnels`
- **Objetivo**: listar, buscar y administrar funnels.
- **Prioridad**: alta.

## Layout

- PageHeader: “Funnels” + CTA “+ Crear funnel”.
- Barra de búsqueda y filtros de estado.
- Desktop: tabla.
- Tablet: tabla con columnas prioritarias.
- Móvil: cards o scroll horizontal con primera columna sticky.

## Columnas

- Nombre.
- Estado (`draft`, `published`, `archived`).
- Conversiones.
- Última edición.
- Acciones.

## Acciones

- Ver detalle/preview.
- Editar en builder.
- Duplicar.
- Eliminar (confirmación).
- Analítica (placeholder).

## Estados

- **loading**: skeleton de filas.
- **empty**: “Aún no tienes funnels” + CTA crear.
- **empty filtrado**: “No hay funnels con estos filtros” + limpiar filtros.
- **error**: reintentar.
- **success**: lista.

## Datos mock

- 3 funnels: draft, published, archived.
- Conversiones y fechas.
- Búsqueda por nombre y filtro por estado.

## Copy

- Título: “Funnels”.
- CTA: “+ Crear funnel”.
- Empty: “Crea tu primer funnel para empezar a captar leads”.
- Eliminar: “Se eliminará el funnel y no se podrá recuperar”.

## Accesibilidad

- Tabla con headers y roles correctos.
- Acciones con label accesible (no solo icono).
- Confirmación de eliminación con foco atrapado.
- Filtros persistentes al volver.

## Criterios de aceptación

- [ ] Lista se ve como el boceto.
- [ ] Búsqueda y filtros funcionan sobre mock.
- [ ] Crear lleva a `/funnels/new`.
- [ ] Eliminar pide confirmación.
- [ ] Empty y error cubiertos.

## Actualizaci?n 2026-12-24

- En la lista de funnels (tabla desktop y cards m?vil) se muestra la direcci?n p?blica real del funnel cuando est? publicado (`publicUrl`, p. ej. `https://dominio/paso-1/` o `https://slug.levertools-sand.website/`) en lugar de solo `/slug`.
- Acci?n **Ver** (icono `ExternalLink` con `aria-label` y `title`) que abre la direcci?n p?blica en una pesta?a nueva con `rel="noopener noreferrer"`; solo aparece cuando el funnel est? publicado y tiene `publicUrl`.
