# Navegación y layout

## Page transitions

- 300–400 ms máximo.
- No retrases la lectura del contenido.
- Fade + translate corto (8–16 px) o shared element.
- Evita transiciones entre rutas si el usuario navega rápido y se encolan.

## View Transitions API

- Úsala si el stack y los navegadores objetivo la soportan.
- Da continuidad a imágenes/títulos entre rutas.
- Define `view-transition-name` solo en elementos estables.
- Respeta `prefers-reduced-motion`.

```css
@media (prefers-reduced-motion: no-preference) {
  ::view-transition-old(root),
  ::view-transition-new(root) {
    animation-duration: 240ms;
  }
}
```

## Shared elements

- El mismo objeto se mueve, no aparece duplicado.
- Mantén proporción y posición.
- Si el layout cambia demasiado, usa fade.

## Modal y drawer

- Overlay fade 180 ms.
- Contenido 220–300 ms.
- Cierra con Escape, overlay y botón.
- Atrapa el foco y devuélvelo al abrir/cerrar.

## Tabs

- Indicador deslizante con `transform`.
- Contenido con fade 120–180 ms.
- No desplaces verticalmente la página al cambiar.

## Acordeón

- Prefiere grid `0fr → 1fr` o un fade con reveal.
- Animar `height` con JS mide y provoca layout.
- En listas grandes, no animes todos.

## Listas

- Entrada con stagger 30–50 ms, máximo 5–7.
- Reorder con FLIP (First, Last, Invert, Play).
- No animes cada fila en actualizaciones masivas.
- En tablas, evita animar alturas.

## Drag and drop

- Elevación y cursor durante el arrastre.
- Placeholder del destino.
- Respeta reduced motion: sin rotaciones ni rebotes.
- Anuncia el resultado si es accesible por teclado.

## Scroll

- Evita scroll-jacking y parallax obligatorio.
- Si hay scroll animations, permite desactivarlas.
- No secuestres el scroll en móvil.

## Reduced motion

- Reemplaza desplazamientos por fade o cambio instantáneo.
- Desactiva shared elements complejos.
- Mantén la jerarquía y el feedback sin movimiento.

## Anti-patrones

- Transición de 800 ms entre páginas.
- Shared element que salta de tamaño.
- Modal que tarda en aparecer.
- Acordeón que empuja el scroll inesperadamente.
- Listas de 50 elementos con stagger.
