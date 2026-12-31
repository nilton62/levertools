# Heurísticas de usabilidad

## 10 heurísticas aplicadas a SaaS

1. **Visibilidad del estado** — loading, guardado, envío, cambios sin guardar.
2. **Lenguaje del usuario** — labels y errores sin jerga técnica.
3. **Control y libertad** — undo, cancelar, volver sin perder datos.
4. **Consistencia** — mismos patrones para acciones iguales.
5. **Prevención de errores** — validación temprana, confirmaciones solo cuando toca.
6. **Reconocer antes que recordar** — opciones visibles, contexto persistente.
7. **Flexibilidad y eficiencia** — atajos para expertos, claridad para nuevos.
8. **Diseño minimalista** — sin ruido que compita con la tarea.
9. **Recuperación de errores** — mensaje claro + acción de solución.
10. **Ayuda y documentación** — contextual y buscable, no un PDF escondido.

## Carga cognitiva

- Una decisión principal por pantalla.
- Agrupa en 3–5 bloques, no en 12 campos sueltos.
- Usa valores por defecto sensatos.
- Evita memoria de códigos o IDs.
- Muestra solo lo necesario para la tarea actual.

## Feedback

- Toda acción tiene respuesta en < 1 s; si tarda, muestra progreso.
- Acciones exitosas confirman sin interrumpir (toast breve).
- Errores aparecen junto al campo o en el contexto de la acción.
- El estado “guardando” debe ser visible y bloquear doble envío.
- Cómo se anima cada feedback: ver `microinteractions`.

## Affordances

- Los controles deben parecer interactivos.
- Lo que no es clickeable no debe tener hover.
- Los enlaces se distinguen de botones.
- Iconos solos necesitan label accesible y tooltip si no son obvios.

## Empty states

- Explican qué es la pantalla y por qué está vacía.
- Ofrecen la acción principal para empezar.
- No muestran una tabla vacía sin contexto.
- Si hay filtros activos, ofrecen limpiarlos.

## Errores

- Mal: “Error 422”.
- Bien: “El correo ya está registrado. Inicia sesión o usa otro correo.”
- Conserva los datos y ofrece reintento.
- No culpes al usuario.

## Anti-patrones

- Confirmar todo “por seguridad”.
- Ocultar la acción principal en un menú.
- Validar solo al enviar.
- Mensajes que no dicen cómo resolver.
- Estados de carga que hacen saltar el layout.
