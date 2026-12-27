# Flujo: builder

Pantalla: [Funnel Builder](../screens/funnel-builder.md).

```mermaid
flowchart TD
  A[Abrir builder] --> B[Seleccionar paso]
  B --> C[Seleccionar bloque]
  C --> D[Editar en inspector]
  D --> E[Autosave]
  E --> F{¿Guardado?}
  F -- Error --> G[Reintentar / conservar cambios]
  F -- Sí --> H[Preview]
  H --> I[Publicar]
  I --> J[Flujo publish]
```

## Acciones

- Agregar/reordenar/duplicar/eliminar paso.
- Insertar/reordenar/duplicar/eliminar bloque.
- Editar contenido y estilos.
- Autosave con estado visible.
- Undo/redo.
- Preview desktop/tablet/mobile.
- Abrir IA.
- Publicar.

## Estados

- **loading** del funnel.
- **empty** sin pasos.
- **saving** / **saved** / **save error**.
- **preview**.
- **error** al cargar el funnel.

## Reglas

- No perder cambios al cambiar de paso.
- Confirmar al salir con cambios sin guardar.
- Undo cubre cambios de contenido y estructura.
- El inspector solo muestra propiedades relevantes.
- El canvas no se re-monta al cambiar de viewport.

## Atajos

`Ctrl/Cmd+S`, `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, `Delete`, `Escape`.

## Criterios de aceptación

- [ ] Editar un bloque actualiza canvas y preview.
- [ ] Autosave muestra estado.
- [ ] Error de guardado conserva cambios.
- [ ] Undo/redo funciona.
- [ ] Navegación por teclado.
