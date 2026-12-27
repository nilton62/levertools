# Plantilla de flujo

Copia y adapta este diagrama. Incluye camino feliz, ramas, errores y salida.

```mermaid
flowchart TD
  A[Entrada: dashboard] --> B{¿Tiene cuenta?}
  B -- No --> C[Registro]
  B -- Sí --> D[Onboarding]
  C --> D
  D --> E[Crear primer proyecto]
  E --> F{¿Datos válidos?}
  F -- No --> G[Error junto al campo]
  G --> E
  F -- Sí --> H[Proyecto creado]
  H --> I[Empty state con siguiente acción]
```

## Checklist del flujo

- [ ] Punto de entrada definido.
- [ ] Camino feliz sin pasos innecesarios.
- [ ] Ramas y permisos cubiertos.
- [ ] Errores con recuperación.
- [ ] Estado final y siguiente paso.
- [ ] Salida clara, sin callejón sin salida.
- [ ] Cada paso tiene un objetivo único.
- [ ] Se puede volver sin perder datos.

## Notación

- `[ ]` acción o pantalla.
- `{ }` decisión.
- `-- label -->` rama.
- Un diagrama por flujo principal; no mezcles onboarding con facturación.
