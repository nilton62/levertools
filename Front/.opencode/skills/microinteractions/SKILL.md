---
name: Microinteractions & Animations
description: Diseña microinteracciones, transiciones y estados interactivos con duración/easing consistentes, feedback claro, movimiento accesible y rendimiento compositor. Úsala para hover, focus, loading, éxito, error, modales, tabs, listas y navegación.
---

# Microinteractions & Animations

Guía para que la interfaz responda con movimiento claro y consistente. Define **cómo cambia** un elemento entre estados; el estilo en reposo es de `frontend-design`, la semántica de estados de `ui-ux-design` y el costo de `frontend-performance`.

## Cuándo usar

- Definir transiciones de hover, focus, pressed, disabled, loading, éxito y error.
- Diseñar feedback de acciones (guardar, copiar, toggles, toasts, undo).
- Animar entrada/salida de modales, tabs, acordeones, listas y rutas.
- Revisar accesibilidad de movimiento y consistencia de duración/easing.
- No la uses para colores/tokens visuales (`frontend-design`), flujos (`ui-ux-design`) ni presupuestos de carga (`frontend-performance`).

## Principios

- El movimiento comunica causalidad y continuidad, no decora.
- Rápido por defecto: micro 100–200 ms, componente 200–300 ms, página 300–400 ms.
- Una animación por interacción; no compitas contigo mismo.
- El elemento que cambia se transforma, no se reemplaza.
- Respeta `prefers-reduced-motion`.
- Nada de movimiento que bloquee la interacción o retrase la respuesta.
- Anima `transform` y `opacity`, no propiedades de layout.

## Anatomía

1. **Trigger**: qué inicia la interacción (click, hover, foco, carga, dato nuevo).
2. **Reglas**: qué cambia y en qué orden.
3. **Feedback**: qué ve o siente el usuario.
4. **Loop/modo**: estados repetidos o condiciones especiales.

## Tokens de movimiento

| Token | Valor | Uso |
| --- | --- | --- |
| `--motion-instant` | `80ms` | Micro-feedback, pressed |
| `--motion-fast` | `120ms` | Hover, focus, color |
| `--motion-base` | `180ms` | Componentes, inputs, cards |
| `--motion-slow` | `240ms` | Modales, drawers, tabs |
| `--motion-slower` | `320ms` | Page transitions, shared elements |
| `--motion-max` | `400ms` | Máximo salvo caso cinematográfico |

Easing:

- `--ease-standard`: `cubic-bezier(0.2, 0, 0, 1)` — la mayoría.
- `--ease-enter`: `cubic-bezier(0, 0, 0.2, 1)` — entra.
- `--ease-exit`: `cubic-bezier(0.4, 0, 1, 1)` — sale.
- `--ease-emphasized`: `cubic-bezier(0.2, 0.8, 0.2, 1)` — énfasis.
- `linear` solo para progreso o loops.

Detalle y CSS en `references/motion-tokens.md` y `assets/motion-tokens.css`.

## Estados interactivos

- Hover: cambio sutil de superficie/borde, 120 ms.
- Focus-visible: anillo inmediato; el foco no se anima fuera de vista.
- Pressed: escala 0.97–0.98 o cambio de luminosidad, 80–120 ms.
- Disabled: sin hover ni animación; cambio estático.
- Loading: spinner/skeleton; bloquea doble envío.
- Success: check/confirmación breve, 180–240 ms.
- Error: mensaje + borde; shake solo si aporta, nunca en loops.
- Selected/expanded: indicador que se mueve con continuidad.

Detalle en `references/state-transitions.md`.

## Feedback

- Acción → respuesta inmediata (≤ 100 ms percibidos).
- Toast breve, no modal, para éxito reversible.
- Copy/save: confirmación junto al control.
- Toggles: el pulgar se mueve; el color no es el único indicador.
- Undo para acciones reversibles; confirmación solo para irreversibles.
- Optimistic UI con rollback visible si falla.

Detalle en `references/feedback-patterns.md`.

## Navegación y layout

- Page transitions cortas (300–400 ms); no retrases la lectura.
- View Transitions API para continuidad si el stack la soporta.
- Shared elements: el mismo objeto se mueve, no aparece duplicado.
- Modal/drawer: overlay + contenido; cierra con Escape.
- Tabs: indicador deslizante, contenido con fade corto.
- Acordeón: altura animada solo si no hay reflow costoso; alternativa con grid.
- Listas: stagger 30–50 ms, máximo 5–7 elementos; reorder con FLIP.

Detalle en `references/navigation-and-layout.md`.

## Accesibilidad

- `prefers-reduced-motion: reduce`: reemplaza movimiento por fade corto o cambio instantáneo.
- Nada de parallax, zoom o desplazamientos grandes en modo reducido.
- No flashes > 3 por segundo.
- El movimiento no es el único indicador de estado.
- `aria-live` para cambios anunciados; no anuncies cada frame.
- Permite pausar/detener animaciones automáticas.

Detalle en `references/accessibility.md`.

## Implementación

- CSS transitions para estados simples; keyframes para entradas/salidas.
- WAAPI para control fino y cancelación.
- Librerías (Framer Motion, GSAP) solo si el repo ya las usa; no las impongas.
- `will-change` solo durante la animación.
- Limpia animaciones y listeners al desmontar.
- Respeta reduced motion en CSS y JS.

Detalle en `references/implementation.md` y recetas en `assets/recipes.md`.

## Testing

- Tests de interacción: el estado final es correcto.
- Playwright con `reducedMotion: "reduce"`.
- Regresión visual si el repo ya la usa.
- Sin `waitForTimeout` arbitrarios; espera por estado/atributo.
- Revisa que las animaciones no bloqueen clicks.

Detalle en `references/testing.md`.

## Anti-patrones

- Animar cada elemento de la página.
- Bounce/spring en todo.
- Animar `width`, `height`, `top`, `left` o `margin`.
- Duraciones > 400 ms en UI.
- Retrasar la interacción hasta que termine la animación.
- Parallax/scroll-jacking sin control.
- Ignorar `prefers-reduced-motion`.
- Animaciones infinitas en background.

## Flujo de trabajo

1. Identifica trigger y estado final.
2. Elige token de duración/easing.
3. Implementa con `transform`/`opacity`.
4. Prueba reduced motion, teclado y performance.
5. Revisa `references/motion-checklist.md`.

## Referencias

- `references/motion-principles.md`
- `references/motion-tokens.md`
- `references/state-transitions.md`
- `references/feedback-patterns.md`
- `references/navigation-and-layout.md`
- `references/accessibility.md`
- `references/implementation.md`
- `references/testing.md`
- `references/motion-checklist.md`
- `assets/motion-tokens.css`
- `assets/recipes.md`
