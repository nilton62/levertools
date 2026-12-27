# ADR 0001 — Renderer compartido y paridad de export

- **Estado**: aceptado
- **Fecha**: 2026-12-10
- **Área**: renderer / export

## Contexto

El builder, el preview y el HTML exportado deben verse y funcionar igual. Mantener dos renderers (React para el editor y strings/HTML para el export) genera divergencias visuales y de comportamiento.

## Decisión

- Un único `PageRenderer` en `src/render/` con modos `edit`, `preview` y `static`.
- Los bloques viven en un registry y usan las mismas clases CSS de `src/styles/landing.css`.
- El export usa el mismo renderer en modo `static`, renderizado con `renderToStaticMarkup`.
- El CSS del export sale de `landing.css?inline`, no del CSS completo del builder.
- Las interacciones del export viven en un runtime vanilla (`src/export/runtime.js`).

## Alternativas consideradas

- Renderer separado en strings: más simple, pero propenso a divergencias.
- Exportar un bundle React: paridad alta, pero el requisito es HTML/CSS/JS estático sin React.
- Web Components compartidos: posible, pero más costoso para el equipo actual.

## Consecuencias

- Positivas: paridad por construcción; un solo lugar para cambiar un bloque.
- Negativas: el export depende de SSR en el navegador y de mantener el runtime vanilla.
- Migración: ninguna; el schema es la fuente de verdad.
- Impacto: cualquier cambio de bloque debe verificar builder, preview y export.

## Referencias

- `src/render/page-renderer.tsx`
- `src/export/export-static.ts`
- `docs/builder/static-export.md`
- `docs/builder/parity-testing.md`
- `docs/builder/changelog.md`
