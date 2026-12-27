---
name: Frontend Testing
description: Diseña y escribe pruebas de componentes, integración y funcionalidades con RTL, user-event, MSW, Playwright, fixtures, tests de accesibilidad y CI. Úsala para decidir qué testear, evitar flakiness y cubrir flujos críticos.
---

# Frontend Testing

Guía para testear comportamiento con confianza y bajo coste. La implementación React es de `react-best-practices`; el movimiento de `microinteractions`; la seguridad de `web-app-security`.

## Cuándo usar

- Decidir qué testear y en qué nivel.
- Escribir tests de componente, integración o E2E.
- Mockear red, fechas, timers o módulos.
- Arreglar tests flaky o lentos.
- Configurar cobertura y CI.
- No la uses para implementar el componente (`react-best-practices`) ni para tests de authz (`web-app-security`).

## Estrategia

| Nivel | Qué cubre | Coste | Cantidad |
| --- | --- | --- | --- |
| Unit | Lógica pura, utils, reducers | Bajo | Muchos |
| Component | Render, eventos, estados de un componente | Bajo/medio | Muchos |
| Integration | Varios componentes, providers, red mockeada | Medio | Bastantes |
| E2E | Recorridos críticos de usuario | Alto | Pocos |

- Prioriza component/integration sobre E2E.
- E2E solo para caminos que rompen el negocio.
- No testees implementación ni estilos.

Detalle en `references/strategy.md`.

## Componentes

- Renderiza como usuario, no como desarrollador.
- Queries por rol/label/texto; `testid` como último recurso.
- Interactúa con `user-event`, no `fireEvent`.
- Cubre props/variantes, estados y errores.
- Hooks con `renderHook` si tienen lógica no trivial.

Detalle en `references/component-tests.md` y `assets/component-test-template.tsx`.

## Integración

- Monta varios componentes con sus providers/router.
- Mockea la red con MSW, no el hook.
- Cubre formularios y los estados definidos en `ui-ux-design`.
- Verifica la costura entre UI y datos.

Detalle en `references/integration-tests.md`.

## E2E / funcionalidades

- Cubre login, CRUD, checkout, permisos y onboarding.
- Usa `storageState` para auth.
- Selectores accesibles; sin CSS/XPath frágil.
- Fixtures y datos deterministas.
- Trace y screenshot en fallo.

Detalle en `references/e2e-tests.md` y `assets/e2e-template.ts`.

## Mocks y fixtures

- MSW para HTTP; módulos solo cuando no hay costura.
- Factories/builders para datos; no fixtures gigantes.
- Fake timers solo cuando el tiempo importa.
- No mockees lo que quieres probar.
- Mantén los mocks cerca del contrato real.

Detalle en `references/mocks-and-fixtures.md`.

## Async y flakiness

- `findBy*` para aparición; `waitFor` para condiciones.
- Nunca `waitForTimeout` ni sleeps.
- Fechas/IDs aleatorios deterministas.
- Aísla estado entre tests.
- Retries solo para infraestructura, no para tapar bugs.

Detalle en `references/async-and-flakiness.md`.

## Accesibilidad

- Queries por rol ya validan semántica.
- Prueba teclado, foco y labels.
- `jest-axe`/`axe-core` como red, no como única prueba.
- Un test a11y no sustituye revisión manual.

Detalle en `references/accessibility-tests.md`.

## Visual regression

- Solo si el repo ya la usa.
- Desactiva animaciones y estabiliza fuentes/datos.
- Viewports definidos y revisión de diffs.
- No apruebes screenshots sin mirar.

Detalle en `references/visual-regression.md`.

## Cobertura y CI

- Cobertura como señal, no objetivo.
- Threshold por líneas cambiadas o módulo crítico.
- Sharding/caché si la suite es lenta.
- Artefactos (trace, screenshot, reporte) en fallo.
- Gate en PR para lint + typecheck + tests.

Detalle en `references/coverage-and-ci.md`.

## Anti-patrones

- Testear implementación (estado interno, nombres de funciones).
- Snapshots gigantes.
- `fireEvent` para todo.
- Mockear todo, incluida la lógica bajo test.
- `waitForTimeout`/sleeps.
- Tests dependientes del orden.
- E2E para cada variante visual.
- Aprobar snapshots sin revisar.
- Cobertura 100 % con tests frágiles.

## Flujo de trabajo

1. Identifica el riesgo y el nivel adecuado.
2. Prepara datos/fixtures y mocks.
3. Escribe el test de comportamiento.
4. Ejecuta y elimina flakiness.
5. Verifica en CI.
6. Revisa `references/testing-checklist.md`.

## Referencias

- `references/strategy.md`
- `references/component-tests.md`
- `references/integration-tests.md`
- `references/e2e-tests.md`
- `references/mocks-and-fixtures.md`
- `references/async-and-flakiness.md`
- `references/accessibility-tests.md`
- `references/visual-regression.md`
- `references/coverage-and-ci.md`
- `references/testing-checklist.md`
- `assets/component-test-template.tsx`
- `assets/e2e-template.ts`
