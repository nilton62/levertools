# ADR 0003 — Modelo de estilos por bloque

- **Estado**: aceptado
- **Fecha**: 2026-12-11
- **Área**: builder / renderer / schema

## Contexto

Los estilos estaban repartidos entre props planas (`titleSize`, `titleAlign`, `fontFamily`, `marginTop`, etc.), clases fijas de `landing.css` y controles ad-hoc por bloque. Eso funcionaba para el MVP, pero no permitía personalizar fondo, borde, radio, sombra, media, botones ni estilos por dispositivo sin añadir más props sueltas.

## Decisión

- Añadir `Block.style?: BlockStyle` al schema, manteniendo `props` como contenido.
- Agrupar los estilos en:
  - `background`
  - `border`
  - `effects`
  - `layout`
  - `typography` por campo
  - `media`
  - `button`
  - `form`
  - `responsive` (tablet/móvil)
  - `advanced` (ancla y visibilidad)
- Añadir `FunnelStep.tokens` para sobrescribir tokens del tema.
- Aplicar los estilos base como estilos inline en la raíz del bloque.
- Resolver los overrides responsive con clases y CSS variables (`lp-fs-tablet`, `lp-align-mobile`, `lp-hide-*`, `lp-rt-*`, `lp-rm-*`) y container queries.
- Mantener el espaciado base en props; los overrides de padding viven en `style.responsive`.
- El panel de configuración se divide en **Contenido** y **Diseño**.
- Compartir el modelo entre builder, preview y export.

## Alternativas consideradas

- Seguir añadiendo props planas: simple a corto plazo, inmanejable con 10+ bloques.
- Guardar CSS por bloque: más flexible, pero difícil de validar, migrar y mantener paridad.
- Depender solo del tema: no permite personalización por bloque.

## Consecuencias

- Positivas:
  - Un vocabulario único para todos los bloques.
  - Los bloques futuros reutilizan las mismas primitivas.
  - Preview y export comparten el mismo renderer y las mismas variables.
  - Los overrides responsive no necesitan CSS inline imposible.
- Negativas:
  - Hay dos fuentes de verdad temporales: `props` para contenido/espaciado y `style` para el resto.
  - El renderer debe resolver legado + estilo nuevo.
- Compatibilidad:
  - `style` es opcional; los bloques existentes siguen renderizando.
  - No hay migración destructiva.
- Verificación:
  - Estilos de fondo, borde, sombra, tipografía, media, botón y responsive en builder, preview y export.
  - Los bloques sin `style` mantienen su apariencia actual.

## Referencias

- `src/lib/api/types.ts`
- `src/render/block-style.ts`
- `src/render/block-renderer.tsx`
- `src/features/builder/style-panel.tsx`
- `src/features/builder/floating-settings.tsx`
- `docs/builder/schema.md`
- `docs/builder/blocks.md`
- `docs/builder/changelog.md`
