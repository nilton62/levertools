---
name: Builder Change Documentation
description: Documenta cada cambio del builder de Levertools en docs/builder y docs/design. Úsala al modificar builder, dnd, schema, bloques, temas, IA, preview o export para mantener changelog, ADRs y arquitectura actualizados.
---

# Builder Change Documentation

Regla: **ningún cambio del builder se considera terminado sin documentación actualizada en `docs/`**.

## Cuándo usar

- `src/features/builder/**`
- `src/render/**`
- `src/export/**`
- `src/styles/landing.css`
- `src/lib/api/types.ts` si toca `FunnelStep`, `Block`, `ThemeId` o AI
- `src/mocks/fixtures.ts` o `src/mocks/handlers.ts` si cambia el contrato del builder
- Cualquier cambio en schema, bloques, temas, IA, drag and drop, preview o export.

## Antes de tocar código

1. Lee `docs/builder/README.md`.
2. Lee el documento afectado según `references/change-map.md`.
3. Revisa `docs/builder/changelog.md` para no repetir o contradecir cambios.
4. Si es una decisión arquitectónica, revisa `docs/builder/decisions/`.

## Después de tocar código

Actualiza en el mismo cambio:

1. El documento específico (`architecture`, `schema`, `blocks`, `ai-generation`, `drag-and-drop`, `static-export`, `parity-testing`).
2. `docs/design/screens/funnel-builder.md` si cambió la UI/UX.
3. `docs/builder/changelog.md` **siempre**.
4. `docs/builder/decisions/` si hay decisión nueva o cambio de rumbo.
5. `docs/design/domain-model.md` si cambió el contrato.
6. `docs/builder/README.md` o `docs/design/README.md` si agregaste un documento.

## Changelog

Formato obligatorio en `references/changelog-format.md`.

Entrada mínima:

- fecha,
- tipo,
- resumen,
- código tocado,
- docs actualizados,
- impacto,
- migración/compatibilidad,
- verificación.

## ADR

Crea un ADR en `docs/builder/decisions/` cuando:

- cambias el modelo de datos o la versión del schema,
- cambias el renderer o el export,
- agregas una dependencia estructural (dnd, IA, SSR, zip),
- cambias la estrategia de temas o bloques,
- tomas una decisión difícil de revertir.

Plantilla en `assets/adr-template.md`.

## Reglas

- Documenta en español, claro y breve.
- No dupliques reglas de skills; enlaza.
- No dejes el changelog vacío ni “varios cambios”.
- No cambies el schema sin migración documentada.
- No cambies un bloque sin actualizar registry, docs y verificación.
- No cambies el export sin revisar paridad builder/preview/export.
- Enlaza archivos con rutas relativas y verifica que existan.
- Si el cambio es solo documentación, también va al changelog como `docs`.
- Mantén `docs/builder/` como fuente de verdad de la arquitectura del builder.

## Definition of done

Checklist completa en `references/definition-of-done.md`.

## Referencias

- `references/change-map.md`
- `references/changelog-format.md`
- `references/definition-of-done.md`
- `assets/changelog-entry-template.md`
- `assets/adr-template.md`
- `docs/builder/README.md`
- `docs/builder/changelog.md`
- `docs/builder/decisions/README.md`
