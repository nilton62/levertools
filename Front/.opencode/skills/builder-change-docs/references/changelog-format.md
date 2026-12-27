# Formato del changelog

Archivo: `docs/builder/changelog.md`.

## Reglas

- Más reciente primero.
- Una entrada por cambio significativo.
- No agrupes cambios no relacionados.
- Enlaza documentos y archivos relevantes.
- Si hay decisión arquitectónica, enlaza el ADR.
- Si hay migración, dilo explícitamente.

## Tipos

- `feature`
- `fix`
- `refactor`
- `schema`
- `design`
- `ai`
- `export`
- `performance`
- `security`
- `docs`

## Plantilla

```md
## YYYY-MM-DD — Título corto

- **Tipo**: feature | fix | refactor | schema | design | ai | export | docs
- **Resumen**: qué cambió y por qué.
- **Código**: archivos o carpetas tocadas.
- **Docs**: documentos actualizados.
- **Impacto**: UI, schema, export, compatibilidad.
- **Migración**: necesaria o “ninguna”.
- **Verificación**: typecheck, build, tests o prueba manual.
- **ADR**: enlace si aplica.
```

## Ejemplo

```md
## 2026-12-10 — Pasos del builder al header

- **Tipo**: design
- **Resumen**: los pasos pasan de la barra lateral a una barra horizontal en el header.
- **Código**: `src/features/builder/builder-page.tsx`, `src/features/builder/dnd/sortable.tsx`
- **Docs**: `docs/design/screens/funnel-builder.md`, `docs/builder/drag-and-drop.md`
- **Impacto**: mejora de espacio y jerarquía; sin cambios de schema.
- **Migración**: ninguna.
- **Verificación**: typecheck, build y smoke de drag and drop.
```
