# Tooling

## Regla

No impongas herramientas nuevas sin acuerdo. Si el repo ya las usa, sigue su configuración y no la dupliques.

## ESLint

Reglas útiles (si el repo las soporta):

- `no-unused-vars`
- `no-console` (con excepciones)
- `no-explicit-any`
- `complexity` (p. ej. ≤ 10)
- `max-depth` (p. ej. ≤ 3)
- `max-params` (p. ej. ≤ 3)
- `max-lines` por archivo (señal, no dogma)
- `import/no-cycle`
- `import/order` si el equipo lo quiere

No añadas una regla sin corregir el código o sin plan de migración.

## Prettier

- Formato automático, sin discusiones.
- Configura una vez.
- No mezcles con reglas de estilo de ESLint.

## TypeScript

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "exactOptionalPropertyTypes": true
  }
}
```

- `strict` es el mínimo.
- `noUncheckedIndexedAccess` evita `undefined` inesperado.
- Endurece por etapas si el repo es legacy.

## Código muerto

- `knip` o `ts-prune`.
- Elimina exports/archivos no usados.
- Revisa antes de borrar: puede ser API pública.

## Dependencias

- `dependency-cruiser` para reglas de capas y ciclos.
- `depcheck` para dependencias sin usar.
- Lockfile en el repo.
- Auditoría de seguridad en CI.

## Tests

- Cobertura como señal, no objetivo.
- Tests rápidos en pre-commit; suite completa en CI.
- No bloquees por cobertura global si el equipo no lo acordó.

## CI

- Lint.
- Typecheck.
- Tests.
- Build.
- Detección de ciclos/código muerto si existe.

## Pre-commit

- Prettier + lint-staged si el repo lo usa.
- No ejecutes la suite completa en cada commit si es lenta.

## Documentación

- Comandos en README.
- Reglas en `CONTRIBUTING.md` si existen.
- No dupliques la config en prosa.

## Anti-patrones

- `eslint-disable` masivo.
- Reglas nuevas que rompen todo el repo.
- Prettier y ESLint peleando.
- Cobertura como único criterio de calidad.
- Dependencias sin lockfile.
