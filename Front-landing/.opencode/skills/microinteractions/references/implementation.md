# Implementación

## CSS transitions

Para estados simples (hover, focus, press):

```css
.btn {
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    transform var(--motion-instant) var(--ease-standard);
}

.btn:active:not(:disabled) {
  transform: scale(var(--motion-scale-press));
}
```

- No uses `transition: all`.
- Anima solo propiedades compositor-friendly.
- Evita `box-shadow` en listas grandes.

## CSS keyframes

Para entradas/salidas:

```css
@keyframes fade-up {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.modal {
  animation: fade-up var(--motion-slow) var(--ease-enter);
}
```

- La salida necesita una clase/estado; no puedes animar `display: none` directamente.
- Usa `@starting-style` o WAAPI si el navegador lo soporta.

## WAAPI

Para control fino, cancelación y secuencias:

```js
const animation = element.animate(
  [
    { opacity: 0, transform: "translateY(8px)" },
    { opacity: 1, transform: "translateY(0)" },
  ],
  { duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" },
);

animation.finished.then(() => {
  /* estado final */
});
```

- Cancela al desmontar/navegar (`animation.cancel()`).
- Respeta reduced motion antes de crear la animación.
- No mezcles WAAPI y CSS sobre la misma propiedad.

## Librerías

- Usa Framer Motion, GSAP o similares **solo si el repo ya las tiene**.
- No añadas una librería por una transición simple.
- Si existe, sigue sus patrones y tokens.
- Evita dos librerías de animación en el mismo proyecto.

## Rendimiento

- Anima `transform` y `opacity`.
- Evita `width`, `height`, `top`, `left`, `margin`, `box-shadow` en loops.
- `will-change` solo durante la animación; retíralo después.
- No leas layout en cada frame.
- Para listas grandes, anima el contenedor o usa virtualización.
- Verifica con `frontend-performance`.

## Limpieza

- Cancela animaciones y listeners al desmontar.
- Limpia timers de toasts y optimistic UI.
- No dejes animaciones infinitas en background.
- Pausa con `visibilitychange` si aplica.

## Reduced motion en JS

```js
const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

const duration = reduceMotion ? 0 : 180;
```

## Anti-patrones

- `transition: all 0.3s`.
- Animar `height` con JS en listas largas.
- `will-change` permanente en muchos elementos.
- Mezclar CSS y JS sobre `transform`.
- Ignorar la cancelación al navegar.
