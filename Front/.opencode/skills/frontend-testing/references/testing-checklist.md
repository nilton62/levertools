# Checklist de testing — previa a entregar

## Estrategia

- [ ] El nivel elegido (unit/component/integration/E2E) es el adecuado.
- [ ] Se cubre el riesgo principal, no solo el caso feliz.
- [ ] No hay tests de implementación.
- [ ] Los nombres describen comportamiento.

## Componentes

- [ ] Queries por rol/label/texto.
- [ ] `user-event` con `await`.
- [ ] Estados loading/error/empty cubiertos si aplican.
- [ ] Props/variantes relevantes probadas.
- [ ] Sin asserts de CSS.

## Integración

- [ ] Providers/router reales donde aportan.
- [ ] Red con MSW, no hooks mockeados.
- [ ] Flujo completo: validación, submit, éxito/error.
- [ ] Datos y contrato realistas.

## E2E

- [ ] Solo recorridos críticos.
- [ ] Selectores accesibles.
- [ ] `storageState` para auth.
- [ ] Datos deterministas y aislados.
- [ ] Trace/screenshot en fallo.

## Mocks

- [ ] MSW para HTTP.
- [ ] Factories con defaults válidos.
- [ ] Sin sobre-mockeo.
- [ ] Fechas/IDs deterministas.
- [ ] Sin `waitForTimeout`.

## Accesibilidad

- [ ] Roles y labels correctos.
- [ ] Teclado y foco probados en flujos clave.
- [ ] axe sin violaciones nuevas.
- [ ] Contenido dinámico anunciado.

## Visual

- [ ] Solo si el repo lo usa.
- [ ] Animaciones desactivadas.
- [ ] Fuentes/datos estables.
- [ ] Diffs revisados.

## CI

- [ ] Lint, typecheck y tests pasan.
- [ ] Suite rápida y estable.
- [ ] Artefactos en fallo.
- [ ] Sin retries para tapar bugs.
- [ ] Cobertura revisada donde importa.

## Coherencia con otras skills

- [ ] Implementación React en `react-best-practices`.
- [ ] Movimiento/reduced motion en `microinteractions`.
- [ ] Authz/seguridad en `web-app-security`.
- [ ] Legibilidad de tests en `clean-code`.
