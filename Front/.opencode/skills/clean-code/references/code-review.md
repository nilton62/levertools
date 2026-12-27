# Code review

## Objetivo

Mejorar el código sin bloquear por preferencias. Revisa lo que afecta a corrección, mantenibilidad y riesgo.

## Tamaño

- Ideal: < 400 líneas de diff.
- Un propósito por PR.
- Si es grande, divide o pide una revisión por capas.
- No mezcles refactor y feature.

## Checklist

### Corrección

- [ ] Hace lo que dice.
- [ ] Casos borde cubiertos.
- [ ] Errores manejados.
- [ ] Tests incluidos o justificados.

### Legibilidad

- [ ] Nombres claros.
- [ ] Funciones pequeñas.
- [ ] Sin anidación excesiva.
- [ ] Sin comentarios obvios ni código comentado.

### Modularidad

- [ ] Respeta límites y dirección de dependencias.
- [ ] Sin ciclos.
- [ ] API pública mínima.
- [ ] Sin duplicación innecesaria.

### Tipos

- [ ] Sin `any`.
- [ ] Sin `as` para silenciar.
- [ ] Estados con uniones discriminadas.

### Errores

- [ ] Sin `catch` vacío.
- [ ] Mensajes de usuario vs logs.
- [ ] Sin PII/tokens en logs.

### Tests

- [ ] Prueban comportamiento.
- [ ] Cubren error/empty/loading si aplica.
- [ ] No dependen de implementación.

### Riesgo

- [ ] Migraciones/rollback considerados.
- [ ] Feature flag si aplica.
- [ ] Seguridad y performance revisadas con sus skills.

## Comentarios

- **Bloqueante**: bug, seguridad, pérdida de datos, test roto, deuda grave.
- **Sugerencia**: legibilidad, nombres, estructura.
- **Nit**: estilo/opiniones; no bloquea.

Marca el tipo para evitar discusiones.

## Preguntas útiles

1. ¿Qué pasa si esto falla?
2. ¿Qué pasa con datos vacíos o enormes?
3. ¿Se puede testear más fácil?
4. ¿Este módulo conoce algo que no debería?
5. ¿Hay una abstracción de más o de menos?
6. ¿El nombre explica el dominio?
7. ¿El cambio se puede revertir?

## Plantilla

`../assets/review-template.md`.

## Anti-patrones

- Reescribir el PR por preferencia personal.
- Bloquear por estilo que ya formatea la herramienta.
- Aprobar sin leer los tests.
- Ignorar seguridad/performance.
- Comentar 50 nits y no ver el bug.
