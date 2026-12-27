# Accesibilidad del movimiento

## `prefers-reduced-motion`

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

- No es “cero movimiento” obligatorio: un fade corto suele ser aceptable.
- Elimina desplazamientos, parallax, zoom y rebotes.
- Mantén feedback de estado (color, texto, icono).

## Alternativas

- En vez de `translateY(16px) + fade` → solo fade 120 ms.
- En vez de `scale` → cambio de opacidad/borde.
- En vez de acordeón animado → mostrar/ocultar instantáneo.
- En vez de shared element → corte directo.

## Seguridad vestibular

- Evita movimientos amplios, giros y zoom.
- No uses parallax como requisito.
- No hagas que el fondo se mueva con el scroll.
- Limita el movimiento a lo esencial.

## Flashing

- Nada de flashes > 3 por segundo.
- Evita animaciones estroboscópicas.
- Los spinners deben ser suaves, no parpadeantes.

## Foco

- El foco no se anima fuera de vista.
- No retrases el anillo de foco.
- Al abrir modal/drawer, mueve el foco al contenido.
- Al cerrar, devuélvelo al trigger.

## Anuncios

- Usa `aria-live="polite"` para confirmaciones.
- `assertive` solo para errores críticos.
- No anuncies cada cambio de progreso.
- El cambio visual y el anuncio deben coincidir.

## Movimiento como señal

- No uses solo movimiento para indicar estado.
- Acompaña con texto, icono o `aria-*`.
- El usuario puede tener motion reducido o no ver la animación.

## Controles

- Si hay animación automática > 5 s, ofrece pausa/detener.
- No auto-reproduzcas video con movimiento sin control.
- Respeta `prefers-reduced-motion` en JS también.

## Testing

- Navega con teclado y reduced motion activo.
- Verifica que el estado final es comprensible sin animación.
- Comprueba que no hay contenido que solo aparece al terminar la animación.
