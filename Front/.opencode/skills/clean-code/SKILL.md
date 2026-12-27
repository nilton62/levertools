---
name: Clean Code
description: Escribe código legible, modular y mantenible con nombres claros, funciones pequeñas, límites de módulo, manejo de errores explícito, refactor seguro y code review práctico. Úsala al crear, revisar o refactorizar código TypeScript/JavaScript.
---

# Clean Code

Guía para que el código se entienda, se cambie y se pruebe sin miedo. Aplica a TypeScript/JavaScript y a cualquier lenguaje; los principios son generales. Las decisiones React son de `react-best-practices`, la seguridad de `web-app-security` y el rendimiento de `frontend-performance`.

## Cuándo usar

- Crear o refactorizar módulos, funciones y tipos.
- Revisar legibilidad, tamaño y límites de archivos.
- Reducir deuda técnica o código muerto.
- Escribir o revisar un PR.
- No la uses para decidir la API de un componente React (`react-best-practices`), validar amenazas (`web-app-security`) ni optimizar bundles (`frontend-performance`).

## Principios

- **Legibilidad antes que ingenio**: el código se lee muchas más veces de las que se escribe.
- **KISS**: la solución simple que funciona.
- **DRY con criterio**: duplicar dos veces puede ser mejor que una abstracción equivocada.
- **YAGNI**: no construyas para un futuro hipotético.
- **Una responsabilidad por unidad**: función, archivo, módulo.
- **Alta cohesión, bajo acoplamiento**.
- **Explícito antes que implícito**: sin magia ni efectos ocultos.
- **Boy scout**: deja el código mejor de como lo encontraste.

## Nombres

- Revelan intención: `remainingAttempts`, no `n`.
- Booleanos con `is/has/can/should`.
- Unidades en el nombre: `timeoutMs`, `sizeBytes`, `priceCents`.
- Verbos para funciones: `calculateTotal`, `fetchUser`, `canDelete`.
- Mismo concepto, mismo nombre en todo el repo.
- Sin abreviaturas crípticas ni ruido (`data`, `info`, `manager`, `helper`).

Detalle en `references/naming.md`.

## Funciones

- Pequeñas y con una sola cosa.
- Guard clauses y early return antes que anidar.
- Máximo 3 parámetros; usa un objeto si son más.
- Sin flags booleanos que cambian el comportamiento.
- Efectos secundarios explícitos; prioriza funciones puras.
- Máximo 3 niveles de anidación.

Detalle en `references/functions.md`.

## Módulos y límites

- Agrupa por feature, no por tipo de archivo cuando el dominio manda.
- Define una API pública explícita; evita barrels con `export *`.
- Dirección de dependencias clara: `shared` no importa features; las features no se importan entre sí.
- Sin ciclos ni profundidad excesiva.
- Archivos con una responsabilidad; si pasa de ~300 líneas, revisa.
- Parsea datos externos en el borde.

Detalle en `references/modules-and-boundaries.md`.

## Tipos

- TypeScript estricto; sin `any`.
- `unknown` en bordes y parseo antes de usar.
- Uniones discriminadas para estados y variantes.
- Tipos de dominio, no primitivos sueltos (`UserId`, `Cents`).
- `readonly` cuando no debe mutar.
- Evita `as` para silenciar; valida o refina.

## Comentarios y documentación

- Comentan **por qué**, no **qué**.
- Sin código comentado.
- `TODO`/`FIXME` con dueño o issue.
- JSDoc solo en API pública y comportamiento no obvio.
- ADR para decisiones arquitectónicas.
- README para setup, no para repetir el código.

Detalle en `references/comments-and-docs.md`.

## Errores

- Falla rápido y con contexto.
- Errores tipados o códigos estables.
- No silencies con `catch {}` ni `console.log`.
- Captura solo lo que puedes manejar.
- Conserva la causa (`cause`).
- Distingue mensaje de usuario y detalle interno.

Detalle en `references/error-handling.md`.

## Code smells

- Función/archivo/clase demasiado grandes.
- Anidación profunda y listas de parámetros largas.
- Duplicación o abstracción prematura.
- Feature envy, primitive obsession, clase dios.
- Shotgun surgery y cambios divergentes.
- Comentarios que compensan mal código.
- Código muerto y generalidad especulativa.

Catálogo y refactor en `references/code-smells.md`.

## Refactor

- Tests (o characterization tests) antes de tocar.
- Cambios pequeños que no alteran comportamiento.
- Extraer, renombrar, mover, inline, dividir fases.
- Un refactor por commit/PR.
- Verifica con tests, typecheck y lint.

Detalle en `references/refactoring.md` y `assets/refactor-playbook.md`.

## Tooling

- ESLint + Prettier si el repo ya los usa.
- TypeScript `strict`.
- Reglas de complejidad, profundidad y parámetros.
- `import/no-cycle` y límites de dependencias.
- Detección de código muerto (knip/ts-prune).
- Pre-commit y CI.

Detalle en `references/tooling.md`.

## Code review

- PR pequeño y con un propósito.
- Revisa corrección, nombres, funciones, límites, errores y tests.
- Separa bloqueante de nit.
- La seguridad y performance se revisan con sus skills.

Detalle en `references/code-review.md` y `assets/review-template.md`.

## Anti-patrones

- Nombres genéricos (`data`, `item`, `temp`).
- Funciones de 100 líneas con 6 niveles de anidación.
- `any` y `as` para salir del paso.
- `catch {}` o `catch (e) { console.log(e) }`.
- Archivos de 1000 líneas.
- Capas y wrappers de una línea.
- Comentarios que repiten el código.
- Código comentado “por si acaso”.
- Abstraer antes del tercer uso real.

## Flujo de trabajo

1. Entiende el comportamiento actual y sus tests.
2. Si no hay tests, escribe characterization tests.
3. Refactoriza en pasos pequeños.
4. Verifica tests, typecheck y lint.
5. Revisa con `references/clean-code-checklist.md`.
6. Documenta decisiones no obvias.

## Referencias

- `references/naming.md`
- `references/functions.md`
- `references/modules-and-boundaries.md`
- `references/comments-and-docs.md`
- `references/error-handling.md`
- `references/code-smells.md`
- `references/refactoring.md`
- `references/tooling.md`
- `references/code-review.md`
- `references/clean-code-checklist.md`
- `assets/refactor-playbook.md`
- `assets/review-template.md`
