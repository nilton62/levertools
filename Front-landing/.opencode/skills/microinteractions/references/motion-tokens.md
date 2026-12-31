# Tokens de movimiento

## Escala

```css
:root {
  --motion-instant: 80ms;
  --motion-fast: 120ms;
  --motion-base: 180ms;
  --motion-slow: 240ms;
  --motion-slower: 320ms;
  --motion-max: 400ms;

  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-enter: cubic-bezier(0, 0, 0.2, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);
  --ease-emphasized: cubic-bezier(0.2, 0.8, 0.2, 1);
}
```

## Cuándo usar cada duración

| Token | Uso |
| --- | --- |
| `--motion-instant` | Press, micro-feedback, cambios de icono |
| `--motion-fast` | Hover, focus, color, borde |
| `--motion-base` | Inputs, cards, tabs, acordeón |
| `--motion-slow` | Modal, drawer, toast, sheet |
| `--motion-slower` | Page transition, shared element |
| `--motion-max` | Tope; solo casos justificados |

## Cuándo usar cada easing

| Token | Uso |
| --- | --- |
| `--ease-standard` | La mayoría de transiciones |
| `--ease-enter` | Elementos que aparecen |
| `--ease-exit` | Elementos que desaparecen |
| `--ease-emphasized` | Cambios de layout importantes |
| `linear` | Progreso, spinners, loops |

## Distancia, escala y stagger

```css
:root {
  --motion-distance-sm: 4px;
  --motion-distance-md: 8px;
  --motion-distance-lg: 16px;
  --motion-scale-press: 0.98;
  --motion-stagger: 40ms;
}
```

## Mapeo por componente

- Botón: hover/focus 120 ms; press 80 ms.
- Input: borde/foco 150–180 ms.
- Card: hover 180 ms; selección 200 ms.
- Tab: indicador 200–240 ms; contenido 120 ms.
- Modal: 220–280 ms; overlay 180 ms.
- Drawer: 240–300 ms.
- Toast: 180–240 ms.
- Acordeón: 200–250 ms.
- Página: 300–400 ms.

## Spring

- Úsalo para gestos y arrastres, no para todo.
- `stiffness` alto + `damping` alto = rápido y controlado.
- Evita rebotes visibles en UI funcional.
- Si el repo no usa una librería de spring, prefiere cubic-bezier.

## Reglas

- Los tokens viven en `assets/motion-tokens.css`; no inventes duraciones sueltas.
- Si necesitas un valor nuevo, añade un token y documenta el uso.
- No mezcles `--ease` antiguos con la nueva escala.
- Reduced motion redefine duración a 0–120 ms y elimina desplazamientos.

## Gobernanza

- Un solo archivo de tokens.
- Revisa que no haya `transition: 0.3s` hardcodeado.
- Si un componente necesita otra duración, justifícalo.
- Mantén coherencia con `frontend-design` y `frontend-performance`.
