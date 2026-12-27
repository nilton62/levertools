# Mapa de impacto: código → documentación

Usa esta tabla para saber qué documento actualizar.

| Código / área | Documentos |
| --- | --- |
| `src/features/builder/builder-page.tsx` | `docs/design/screens/funnel-builder.md`, `docs/builder/architecture.md`, changelog |
| `src/features/builder/dnd/**` | `docs/builder/drag-and-drop.md`, changelog |
| `src/features/builder/inspector.tsx` | `docs/design/screens/funnel-builder.md`, `docs/builder/blocks.md`, `docs/builder/schema.md` |
| `src/features/builder/ai-panel.tsx` | `docs/builder/ai-generation.md`, changelog |
| `src/features/builder/preview-modal.tsx` | `docs/builder/parity-testing.md`, changelog |
| `src/render/page-renderer.tsx` | `docs/builder/architecture.md`, `docs/builder/parity-testing.md` |
| `src/render/block-renderer.tsx` | `docs/builder/blocks.md`, `docs/builder/parity-testing.md` |
| `src/render/themes.ts` | `docs/builder/blocks.md`, `docs/builder/ai-generation.md` |
| `src/styles/landing.css` | `docs/builder/blocks.md`, `docs/builder/parity-testing.md` |
| `src/export/export-static.ts` | `docs/builder/static-export.md`, changelog |
| `src/export/runtime.js` | `docs/builder/static-export.md`, `docs/builder/parity-testing.md` |
| `src/lib/api/types.ts` | `docs/builder/schema.md`, `docs/design/domain-model.md` |
| `src/mocks/fixtures.ts` / `handlers.ts` | `docs/builder/schema.md`, `docs/builder/ai-generation.md`, changelog |
| Nueva dependencia del builder | `docs/builder/decisions/`, changelog |
| Cambio de schema o migración | `docs/builder/schema.md`, ADR, changelog |
| Cambio de UI del builder | `docs/design/screens/funnel-builder.md`, changelog |
| Nuevo documento | `docs/builder/README.md` o `docs/design/README.md`, changelog |

## Regla

Si el cambio cruza varias áreas, actualiza todos los documentos afectados. El changelog siempre se actualiza.
