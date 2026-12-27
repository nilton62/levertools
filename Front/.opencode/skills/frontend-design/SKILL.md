---
name: Frontend Design Levertools
description: Sistema visual "Consola nocturna" de la app Levertools: tokens de color (negro grafito, hueso y oro claro), tipografía local (Bricolage Grotesque / Manrope / JetBrains Mono), radios, foco, alturas y reglas de uso de superficies oscuras. Úsala para elegir tokens, tipografía y especificaciones visuales de componentes de la app; la dirección de arte y el pulido viven en spectacular-ui y la crítica en impeccable.
---

# Frontend Design — Consola nocturna

Guía de tokens y especificaciones visuales de la interfaz de la app. Define **con qué** se construye (variables, fuentes, escalas y estados); la **dirección de arte, composición y crítica** las posee `spectacular-ui` + `impeccable`; los flujos y la accesibilidad de experiencia, `ui-ux-design`; el movimiento, `microinteractions`; la adaptación, `responsive-design`; la implementación, `react-best-practices`.

Fuentes de verdad: `DESIGN.md` (raíz), `src/styles/theme.css`, `docs/design/design-system/`. No inventes valores fuera de esta escala.

## Cuándo usar

- Elegir tokens de color, tipografía, spacing, radios, alturas y foco.
- Especificar o revisar el aspecto de un componente o pantalla existente.
- Verificar contraste y consistencia de tokens.
- NO para landings generadas por IA (usan su contrato en `Backend/content/skills`).

## Identidad en una línea

Consola de performance en negro grafito `rgb(8 9 8)`, paneles `rgb(18 21 18)`, texto hueso `rgb(244 246 238)` y un único **oro claro** `rgb(246 214 98)` como señal de acción. Titulares y cifras en Bricolage Grotesque 700; interfaz en Manrope; datos en JetBrains Mono. Sin gradientes, glass, glows ni halos.

## Reglas obligatorias

1. **Solo tokens semánticos** en la app: `bg-bg`, `bg-elevated`, `bg-surface`, `bg-surface-solid`, `border-border`, `text-text`, `text-muted`, `text-subtle`, `text-primary`, `bg-primary`, `text-on-primary`, `bg-overlay`, `text-accent` y estados `success`/`warning`/`danger`. Prohibido hex, HSL, `slate-*`, `sky-*`, `white/*` o gradientes en componentes de la app.
2. **Todo color en `rgb()`/`rgb(... / alpha)`** dentro de `theme.css`. Sin nombres de color ni hex en tokens.
3. **Mundo oscuro único**: la app, el builder y la vista previa comparten los mismos tokens oscuros. `.darkroom` se conserva como marcador semántico del builder y los modales portados siguen aceptando `theme="darkroom"`.
4. **Un solo acento de acción**: oro (`bg-primary text-on-primary`). El hover del botón primario invierte a hueso (`hover:bg-text hover:text-bg`). Máximo un CTA oro por bloque visible; el resto se resuelve con grafito, hueso y espacio.
5. **Sin gradientes, glass, glows, halos radiales ni sombras difusas decorativas**. Las cards son paneles planos con borde de 1 px; solo los overlays llevan sombra neutra (`--shadow-overlay`).
6. **Tipografía**: Bricolage Grotesque 700 para titulares y cifras grandes (tracking `-0.03em`), Manrope para interfaz y cuerpo, JetBrains Mono para metadatos, slugs, URLs, código y datos (`tabular-nums`). Fuentes self-hosted en `public/fonts`; no cargues fuentes externas ni uses Inter/Geist/Space Grotesk/serif editorial.
7. **Radios**: etiquetas y números 4 px, controles 8 px, cards/modales/paneles 12 px. Sin píldoras salvo avatares, spinners e indicadores.
8. **Contraste AA** (4.5:1 cuerpo, 3:1 texto grande y bordes de control). `text-subtle` solo para metadatos cortos, nunca párrafos. Nunca gris sobre color.
9. **Foco visible** en todo control: `focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bg`; los campos usan `focus:border-primary focus:ring-2 focus:ring-primary/25`. Prohibido `outline: none` sin reemplazo.
10. **Alturas de control**: sm 36 px, md 40 px, lg 44 px. Targets táctiles ≥36 px.

## Tokens (resumen)

- Superficie: `--color-bg` (ink), `--color-elevated`, `--color-surface`, `--color-surface-solid`, `--color-border`, `--color-overlay`.
- Texto: `--color-text` (bone), `--color-muted`, `--color-subtle`, `--color-on-primary`.
- Acento y estados: `--color-primary` (oro claro), `--color-accent` (cobalto), `--color-success` (menta), `--color-warning` (ámbar), `--color-danger` (coral).
- Tipografía: `--font-display` (Bricolage Grotesque), `--font-sans` (Manrope), `--font-mono` (JetBrains Mono).
- Radios: `--radius-card: 12px`, `--radius-control: 8px`; etiquetas 4 px.
- Sombra de overlay: `--shadow-overlay`; anillo: `--ring`.

La utilidad `.font-display` aplica Bricolage Grotesque 700 con tracking `-0.03em`. Detalle y valores exactos en `assets/tokens.css` y `references/design-tokens.md`.

## Escala tipográfica

- Display (h1 de página): Bricolage 44 px móvil / 64 px escritorio, `leading-[0.92]`, tracking `-0.03em`.
- Hero de auth: `clamp(3.25rem, 5.4vw, 5.25rem)` con `leading-[0.9]`; palabra clave en oro.
- Título de modal: 28 px. Título de panel/card: 24 px o 32 px en integraciones.
- Cifras KPI: Bricolage 48 px `leading-none`.
- Cuerpo: Manrope 14–16 px `leading-relaxed`; ayudas 12 px.
- Metadatos: mono 12 px; etiquetas cortas en mayúsculas 11 px con tracking `0.06em`. Nunca texto funcional <11 px.
- Máximo dos pesos por bloque; cuerpo en 400/500/600, titulares en 700.

## Layout y espaciado

- Escala 4/8 px: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- App shell: sidebar 248 px; topbar 56 px; contenido `max-w-[1320px]` con padding 20 px (móvil) / 40 px (escritorio).
- Secciones de página separadas 32 px (`space-y-8`); grupos internos 8–12 px.
- Medida de párrafo ≤75 ch (`max-w-[62ch]`/`max-w-[68ch]`).

## Gradientes y sombras

- **Prohibidos los gradientes** en la app (texto, fondo, borde, botones).
- Sin `backdrop-filter` decorativo; sin `box-shadow` de color ni halos.
- Única sombra permitida: `--shadow-overlay` en modales, drawer móvil y overlays.

## Accesibilidad visual

- Contraste AA; estados nunca solo por color (texto e icono).
- Foco visible con anillo oro `primary/60` y offset `bg`.
- Movimiento, duraciones y `prefers-reduced-motion`: `microinteractions`.
- Semántica, teclado y lector de pantalla: `ui-ux-design`.
- Coste de renderizado: `frontend-performance`.

## Anti-patrones

- Volver al look cyan/violeta con gradientes o al papel claro serif editorial.
- Usar el oro como decoración masiva: es señal, no fondo.
- Sombras difusas en filas de cards, bordes de acento gruesos, pills por defecto.
- Texto `rgb()` hardcodeado en componentes; usa clases semánticas.
- Iconos en tiles redondeados decorativos o emojis como iconos.

## Flujo de trabajo

1. Lee `DESIGN.md` y `references/design-tokens.md`.
2. Confirma composición y momento firma con `spectacular-ui`.
3. Aplica tokens y componentes de `references/components.md`.
4. Revisa `references/visual-checklist.md` y ejecuta `impeccable detect` antes de entregar.

## Referencias

- `assets/tokens.css`
- `references/design-tokens.md`
- `references/components.md`
- `references/visual-checklist.md`
