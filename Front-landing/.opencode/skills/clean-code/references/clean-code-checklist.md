# Checklist clean code — previa a entregar

## Nombres

- [ ] Revelan intención.
- [ ] Booleanos con `is/has/can/should`.
- [ ] Unidades en el nombre.
- [ ] Mismo concepto, mismo nombre.
- [ ] Sin abreviaturas crípticas ni ruido.

## Funciones

- [ ] ≤ 30 líneas (señal).
- [ ] Una sola responsabilidad.
- [ ] ≤ 3 parámetros.
- [ ] Sin flags booleanos.
- [ ] Guard clauses / early return.
- [ ] ≤ 3 niveles de anidación.
- [ ] Efectos explícitos.

## Módulos

- [ ] Una responsabilidad por archivo.
- [ ] API pública explícita.
- [ ] Sin ciclos.
- [ ] Dirección de dependencias respetada.
- [ ] Sin `utils.ts` cajón de sastre.
- [ ] Sin imports profundos que salten límites.

## Tipos

- [ ] Sin `any`.
- [ ] `unknown` en bordes + parseo.
- [ ] Uniones discriminadas para estados.
- [ ] Sin `as` para silenciar.
- [ ] `readonly` cuando aplica.

## Comentarios

- [ ] Explican why, no what.
- [ ] Sin código comentado.
- [ ] TODO con dueño/issue.
- [ ] JSDoc solo donde aporta.
- [ ] Decisiones no obvias documentadas.

## Errores

- [ ] Sin `catch {}` ni `console.log`.
- [ ] Errores tipados/códigos.
- [ ] Causa conservada.
- [ ] Mensaje usuario vs log.
- [ ] Sin PII/tokens en logs.
- [ ] Timeout/reintento donde aplica.

## Refactor

- [ ] Tests o characterization tests antes.
- [ ] Cambios pequeños.
- [ ] Sin cambio de comportamiento.
- [ ] Un refactor por PR.
- [ ] Tests, typecheck y lint pasan.

## Tooling

- [ ] Lint sin errores.
- [ ] Typecheck sin errores.
- [ ] Tests pasan.
- [ ] Sin código muerto.
- [ ] Sin `eslint-disable` sin explicación.

## Coherencia con otras skills

- [ ] Decisiones React en `react-best-practices`.
- [ ] Seguridad en `web-app-security`.
- [ ] Performance en `frontend-performance`.
- [ ] No se duplican reglas entre skills.
