# Patrones de feedback

## Regla

Toda acción debe tener respuesta perceptible en ≤ 100 ms. Si el resultado tarda, muestra progreso; si falla, explica y permite recuperar.

## Press / click

- Escala 0.97–0.98 o cambio de luminosidad.
- 80–120 ms.
- No esperes a la red para dar feedback visual.
- Deshabilita durante el envío para evitar doble click.

## Toggle / switch

- El pulgar se mueve en 150–200 ms.
- El estado se entiende sin color (posición + label).
- Persiste el cambio o muestra error y revierte.

## Checkbox

- Trazo de check 120–180 ms.
- No uses animación de rebote.
- El label es clickeable.

## Copiar

- Cambia el icono a check y muestra “Copiado” junto al control.
- 1.5–2 s y vuelve.
- No uses un modal.
- Anuncia con `aria-live` si el cambio no es visible.

## Guardar

- Botón → spinner breve → check o toast.
- No cierres el formulario antes de confirmar si hay riesgo.
- Si falla, conserva los datos y muestra reintento.
- Evita doble submit.

## Like / favorito

- Cambio inmediato (optimistic).
- Animación corta de escala/color, 120–180 ms.
- Si falla la red, revierte y avisa.
- No uses corazones explotando en loops.

## Success check

- Trazo 180–240 ms.
- Acompaña con texto; no solo icono.
- No bloquees la siguiente acción.

## Error

- Mensaje claro junto al campo o a la acción.
- Borde/ícono + texto; no solo color.
- Shake opcional, máximo 1 vez, 200–300 ms.
- No sacudas toda la página.

## Toast

- Éxito reversible: toast breve, no modal.
- Error: toast persistente o inline, con acción.
- Pausa el timer al hover/focus.
- No tapes navegación ni controles.

## Undo

- Para acciones reversibles: “Deshacer” en el toast.
- Ventana de 5–10 s.
- Si el usuario navega, invalida el undo.
- No pidas confirmación para algo reversible.

## Optimistic UI

- Actualiza la UI al instante.
- Si falla, rollback visible + mensaje.
- No lo uses en pagos o acciones irreversibles.

## Accesibilidad

- Estados anunciados con `aria-live` cuando no son visibles.
- No dependas del color.
- Respeta reduced motion.
- Mantén el foco en el control tras la acción.

## Anti-patrones

- Spinner global para un guardado local.
- Toast para errores que requieren acción.
- Confirmación para todo.
- Animación de éxito antes de que el servidor confirme.
- Feedback que desaparece antes de poder leerlo.
