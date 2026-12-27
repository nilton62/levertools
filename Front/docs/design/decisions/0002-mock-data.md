# ADR 0002 — Datos mock

## Estado

Aceptado.

## Contexto

El MVP se enfoca en interfaz y aún no hay backend. Se necesitan estados reales (loading, error, empty) y una transición limpia al API futuro.

## Decisión

- Usar **MSW** para interceptar HTTP en desarrollo y tests.
- Definir fixtures tipadas en `src/mocks/fixtures/`.
- Los componentes llaman a un cliente HTTP tipado (`src/lib/api/`), no a fixtures directamente.
- Los contratos viven en `docs/design/domain-model.md`.
- Los handlers cubren éxito, error, empty y latencia simulada.

## Consecuencias

- La UI se comporta como si hubiera backend.
- Cambiar a API real consiste en dejar de iniciar MSW y apuntar el cliente al backend.
- Los tests de integración reutilizan los mismos handlers.
- No se guardan secretos ni tokens en el frontend.

## Reglas

- Un handler por endpoint.
- Fixtures con defaults válidos y overrides por test.
- Datos deterministas: fechas fijas, IDs estables.
- No mockear la lógica bajo test; mockear el borde HTTP.

## Referencias

- `docs/design/domain-model.md`
- `.opencode/skills/frontend-testing/references/mocks-and-fixtures.md`
- `.opencode/skills/web-app-security/`
