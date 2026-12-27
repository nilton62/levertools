# Flujo: conectar integración

Pantalla: [Integrations](../screens/integrations.md).

```mermaid
flowchart TD
  A[/integrations] --> B[Elegir integración]
  B --> C[Ver detalle/permisos]
  C --> D[Conectar]
  D --> E[OAuth mock]
  E --> F{¿Autorizado?}
  F -- No --> G[Cancelado / error]
  G --> B
  F -- Sí --> H[Estado connected]
  H --> I[Desconectar]
  I --> J[Confirmación]
  J --> K[Estado available]
```

## Pasos

1. Filtrar por categoría.
2. Abrir card.
3. Revisar permisos.
4. Conectar (simula OAuth).
5. Estado connected con fecha.

## Estados

- available, connecting, connected, error.
- Error: permisos denegados o fallo de red.
- Sin permiso: solo lectura.

## Reglas

- No pedir credenciales directamente; usar OAuth mock.
- No guardar tokens de terceros en el frontend.
- Desconectar requiere confirmación.
- Desconectar no elimina datos históricos.

## Criterios de aceptación

- [ ] Conectar cambia a connected.
- [ ] Error permite reintentar.
- [ ] Desconectar confirma.
- [ ] Filtros funcionan.
- [ ] Estados visibles sin depender solo del color.
