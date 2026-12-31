# Checklist de microinteracciones — previa a entregar

## Propósito

- [ ] Cada animación comunica causalidad, continuidad, feedback o estado.
- [ ] No hay animaciones decorativas que compitan con la tarea.
- [ ] Una animación principal por interacción.
- [ ] La interacción responde en ≤ 100 ms percibidos.

## Tokens

- [ ] Se usan `--motion-*` y `--ease-*`; no hay duraciones sueltas.
- [ ] `transition: all` no aparece.
- [ ] Las duraciones están dentro de 80–400 ms.
- [ ] El easing corresponde al tipo de cambio (entrada/salida/standard).

## Estados

- [ ] Hover, focus-visible, pressed y disabled están definidos.
- [ ] Loading bloquea doble envío.
- [ ] Success y error son visibles sin depender solo del color.
- [ ] Selected/expanded tienen indicador persistente.
- [ ] El foco no se anima fuera de vista.

## Feedback

- [ ] Guardar/copiar confirman junto al control.
- [ ] Los toasts no tapan navegación ni controles.
- [ ] Acciones reversibles usan undo, no confirmación.
- [ ] Optimistic UI tiene rollback visible.
- [ ] Los errores se mantienen el tiempo suficiente para leerlos.

## Navegación y layout

- [ ] Page transitions ≤ 400 ms.
- [ ] Modal/drawer cierran con Escape y devuelven foco.
- [ ] Tabs usan indicador deslizante sin mover la página.
- [ ] Acordeón no provoca reflow costoso.
- [ ] Listas con stagger máximo 5–7 elementos.
- [ ] Sin scroll-jacking ni parallax obligatorio.

## Accesibilidad

- [ ] `prefers-reduced-motion` implementado en CSS y JS.
- [ ] Con reduced motion el estado final es comprensible.
- [ ] Sin flashes > 3 por segundo.
- [ ] `aria-live` en confirmaciones/errores.
- [ ] El movimiento no es el único indicador.

## Rendimiento

- [ ] Se anima `transform`/`opacity`, no layout.
- [ ] `will-change` solo durante la animación.
- [ ] Sin long tasks al abrir modal/drawer.
- [ ] Animaciones canceladas al desmontar/navegar.
- [ ] Sin animaciones infinitas en background.

## Testing

- [ ] Tests de interacción con estado final.
- [ ] Playwright con `reducedMotion: 'reduce'`.
- [ ] Sin waits arbitrarios.
- [ ] Regresión visual congelando animaciones si existe.
- [ ] Revisado en móvil y desktop.

## Coherencia con otras skills

- [ ] El estilo en reposo viene de `frontend-design`.
- [ ] La semántica de estados viene de `ui-ux-design`.
- [ ] El costo se validó con `frontend-performance`.
- [ ] La implementación sigue `react-best-practices`.
