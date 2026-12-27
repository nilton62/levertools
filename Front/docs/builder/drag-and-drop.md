# Drag and drop (legado)

> **Deprecado (2026-12-18):** el editor manual de bloques y dnd-kit fue retirado. El builder actual usa generaci?n IA freeform y edici?n visual sobre bloques detectados.

## Librería

`@dnd-kit/core` + `@dnd-kit/sortable` + `@dnd-kit/utilities`.

## Piezas

- `DndContext` global del builder.
- `SortableContext` horizontal para los pasos en la barra del header.
- `SortableContext` vertical por cada lista de bloques, incluidos los contenedores anidados.
- `useSortable` en pasos y bloques.
- `useDraggable` en la paleta de bloques.
- `useDroppable` en canvas, pasos vacíos y `ContainerDropZone` para `section`, `columns` y `feature-grid`.
- `DragOverlay` para el fantasma.
- Cada bloque lleva `parentId` en su data para saber a qué lista pertenece.

## Sensores

- `PointerSensor` con activación de 6 px.
- `TouchSensor` para móvil/tablet.
- `KeyboardSensor` con `sortableKeyboardCoordinates`.
- `prefers-reduced-motion` desactiva animaciones de drop.

## Colisiones

- La collision detection prioriza bloques bajo el puntero.
- Si no hay bloque, prioriza `ContainerDropZone`.
- Si no, usa `closestCenter`.
- Esto permite soltar dentro de `section`, `columns` y `feature-grid` sin que el canvas capture el drop.

## Operaciones

- Reordenar pasos.
- Reordenar bloques en cualquier lista.
- Arrastrar bloque de la paleta al canvas o dentro de un contenedor.
- Al soltar un bloque que no es `section` en la raíz del paso, se envuelve en una **nueva** sección en la posición del drop.
- Si el paso no tiene secciones, esa nueva sección es la primera.
- Al soltar un bloque suelto en el canvas (fuera de cualquier contenedor), también se crea una nueva sección, sin insertarlo en un contenedor existente.
- Si el puntero no está sobre ningún bloque, contenedor o canvas, el drop se cancela.
- Mover bloques entre contenedores y al nivel raíz.
- Duplicar/eliminar bloques anidados.
- Mover arriba/abajo dentro de la lista que corresponda.

## Indicador de inserción

- Al arrastrar un bloque o un elemento de la paleta sobre `section`, `columns` o `feature-grid`, aparece una línea horizontal que sigue el cursor.
- La línea se dibuja solo en el contenedor más interno bajo el puntero.
- Usa `data-drop-indicator` para testearla.
- Es `pointer-events-none`, por lo que no interfiere con el drop.
- Desaparece al soltar o cancelar el drag.

## Datos

- `onDragEnd` actualiza `PageSchema`.
- El árbol de bloques vive en `children`.
- `src/features/builder/tree.ts` contiene `findBlock`, `insertBlock`, `removeBlock`, `moveBlock` y `duplicateBlock`.
- Reutilizar `commit()` y autosave.
- Cada drop entra en el historial de undo.

## Accesibilidad

- Mantener botones subir/bajar como fallback.
- `aria-label` en cada drag handle.
- Anunciar el resultado del drop.
- No depender solo del puntero.

## Qué evitar

- Manipular el DOM directamente.
- Guardar el orden solo en el DOM.
- Usar HTML5 drag and drop nativo.
- Animar `height` o `top/left`.
