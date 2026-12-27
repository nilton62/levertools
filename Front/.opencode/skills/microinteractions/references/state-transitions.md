# Transiciones de estado

## Matriz rápida

| Componente | Estado | Transición |
| --- | --- | --- |
| Botón | hover | Fondo/borde, 120 ms |
| Botón | focus-visible | Anillo inmediato, sin animar |
| Botón | pressed | Escala 0.97, 80 ms |
| Botón | disabled | Sin hover ni transición |
| Botón | loading | Spinner + bloqueo, fade 120 ms |
| Input | focus | Borde + ring, 150–180 ms |
| Input | error | Borde + mensaje, 150 ms |
| Card | hover | Elevación/borde, 180 ms |
| Card | selected | Borde/indicador, 200 ms |
| Switch | toggle | Pulgar 150–200 ms |
| Checkbox | check | Trazo 120–180 ms |
| Tab | change | Indicador 200–240 ms |
| Accordion | open | Altura 200–250 ms |
| Modal | open/close | Fade + scale/translate 220–280 ms |
| Toast | enter/exit | Slide + fade 180–240 ms |
| Fila | hover | Fondo 100–150 ms |
| Skeleton | loop | Shimmer 1.2–1.6 s |

## Botón

```css
.btn {
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    transform var(--motion-instant) var(--ease-standard);
}

.btn:active:not(:disabled) {
  transform: scale(0.98);
}

.btn:disabled {
  transition: none;
}
```

- No animes `box-shadow` en cada hover de listas grandes.
- Loading: spinner sin mover el layout; mantén el ancho.

## Input

- Focus: borde y ring; no muevas el label de forma brusca.
- Error: borde y mensaje; el shake es opcional y máximo 1 vez.
- Validación: no animes cada tecla.

## Card

- Hover sutil: borde/brillo, no salto de 20 px.
- Selected: indicador persistente, no solo color al hover.

## Switch y checkbox

- El pulgar se mueve; el color no es el único indicador.
- No uses bounce en un switch funcional.
- Respeta reduced motion: cambia estado sin deslizar.

## Tabs

- Indicador deslizante con `transform`.
- Contenido: fade corto; no desplaces grandes bloques.
- Mantén la tab activa visible en scroll.

## Acordeón

- Animar `height` provoca layout; usa grid `1fr`/`0fr` o `max-height` con cuidado.
- Alternativa: fade + reveal sin medir altura.
- No animes si el contenido es enorme.

## Modal y drawer

- Overlay: fade 180 ms.
- Contenido: fade + translate/scale 220–280 ms.
- Cierra con Escape y devuelve el foco.
- No retrases la aparición del contenido por la animación.

## Toasts

- Entrada rápida; salida un poco más lenta.
- No muevas el layout de la página.
- Pausa el timer al hover.

## Skeletons

- Shimmer continuo solo mientras carga.
- Respeta reduced motion (sin shimmer; usa opacidad estática).
- Reserva el tamaño final para evitar CLS.

## Anti-patrones

- Animar todos los estados con la misma duración.
- `transition: all`.
- Animar `display` o `visibility` sin fallback.
- Rebotes en toggles.
- Shake en errores de formulario repetidos.
