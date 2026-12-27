# ADR 0002 — dnd-kit para estructura y bloques

- **Estado**: aceptado
- **Fecha**: 2026-12-10
- **Área**: builder / dnd

## Contexto

El builder necesita reordenar pasos, reordenar bloques, arrastrar desde una paleta al canvas y mover bloques entre pasos, con teclado y accesibilidad.

## Decisión

- Usar `@dnd-kit/core` y `@dnd-kit/sortable` en su versión estable.
- Un `DndContext` global.
- `SortableContext` horizontal para pasos y vertical para bloques.
- `useSortable` para pasos/bloques, `useDraggable` para la paleta y `useDroppable` para canvas.
- Sensores pointer, touch y keyboard.
- El orden se guarda en el schema, no en el DOM.
- Mantener botones subir/bajar como fallback accesible.

## Alternativas consideradas

- `@dnd-kit/react` 0.x: API nueva, todavía pre-1.0.
- Pragmatic drag and drop: excelente rendimiento, pero más composición manual y accesibilidad opcional.
- `@hello-pangea/dnd`: muy bueno para listas, menos flexible para paleta/canvas.
- HTML5 drag and drop nativo: peor control táctil y accesibilidad.

## Consecuencias

- Positivas: flexible, accesible, headless y compatible con React 19.
- Negativas: los contenedores anidados requieren collision detection cuidadosa.
- Migración: ninguna.
- Impacto: cada drop debe actualizar el schema y pasar por undo/autosave.

## Referencias

- `src/features/builder/dnd/sortable.tsx`
- `src/features/builder/builder-page.tsx`
- `docs/builder/drag-and-drop.md`
- `docs/builder/changelog.md`
