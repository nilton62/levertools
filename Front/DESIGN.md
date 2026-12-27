---
name: Levertools Front
description: Consola nocturna: negro grafito, tipografía grotesca expresiva y un único oro claro como señal de acción.
colors:
  ink: "rgb(8 9 8)"
  ink-elevated: "rgb(13 15 13)"
  panel: "rgb(18 21 18)"
  panel-bright: "rgb(22 25 22)"
  rule: "rgb(48 53 46)"
  bone: "rgb(244 246 238)"
  bone-muted: "rgb(168 173 160)"
  bone-subtle: "rgb(132 137 124)"
  gold: "rgb(246 214 98)"
  gold-ink: "rgb(12 13 10)"
  cobalt: "rgb(126 166 255)"
  mint: "rgb(94 214 164)"
  amber: "rgb(247 154 72)"
  coral: "rgb(255 122 122)"
typography:
  hero:
    fontFamily: "Bricolage Grotesque, Manrope, system-ui, sans-serif"
    fontSize: "4rem"
    fontWeight: 700
    lineHeight: 0.92
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Bricolage Grotesque, Manrope, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "-0.03em"
  metric:
    fontFamily: "Bricolage Grotesque, Manrope, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1.0
    letterSpacing: "-0.03em"
  display-sm:
    fontFamily: "Bricolage Grotesque, Manrope, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.0
    letterSpacing: "-0.03em"
  modal-title:
    fontFamily: "Bricolage Grotesque, Manrope, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  logo:
    fontFamily: "Bricolage Grotesque, Manrope, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.0
    letterSpacing: "-0.03em"
  panel-title:
    fontFamily: "Bricolage Grotesque, Manrope, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  card-title:
    fontFamily: "Bricolage Grotesque, Manrope, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  body-lg:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  title:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0em"
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
  meta:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.02em"
  micro:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.06em"
rounded:
  tag: "4px"
  control: "8px"
  card: "12px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  xxl: "64px"
components:
  button-primary:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.gold-ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.bone}"
    textColor: "{colors.ink}"
  button-secondary:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.bone}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  input:
    backgroundColor: "{colors.ink-elevated}"
    textColor: "{colors.bone}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "40px"
  card:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.bone}"
    rounded: "{rounded.card}"
    padding: "24px"
---

# Design System: Levertools Front

## Overview

**Creative North Star: "Consola nocturna"**

La app es una consola de performance: negro grafito (`rgb(8 9 8)`), paneles apenas elevados con filetes de 1 px y un único **oro claro** (`rgb(246 214 98)`) como señal de acción, selección y dato activo. La energía viene de la tipografía: **Bricolage Grotesque** en pesos altos para titulares y cifras gigantes, **Manrope** para la interfaz y **JetBrains Mono** para datos, slugs y estados. Nada de gradientes, glass, glows ni halos.

Es el mundo de quien opera campañas y funnels todos los días: alto contraste, lectura rápida, jerarquía contundente y un acento que se reconoce al instante. El builder y la landing preview comparten el mismo mundo oscuro; la landing generada sigue siendo la superficie más luminosa del canvas.

**Key Characteristics:**
- Negro grafito `rgb(8 9 8)`, paneles `rgb(18 21 18)` y oro claro `rgb(246 214 98)` como único acento de acción.
- Titulares y cifras en Bricolage Grotesque 700 con tracking negativo; UI Manrope; datos JetBrains Mono.
- Radios 4 px (etiquetas), 8 px (controles) y 12 px (paneles).
- Cards planas con borde de 1 px; sin sombras difusas fuera de overlays.
- Estado activo en bloque oro con texto tinta (nav, CTA, paso activo, toggle).

## Colors

Paleta de dos familias: grafito y hueso, con el oro como única señal; verde menta, ámbar y coral solo para estados.

### Primary
- **Gold** `rgb(246 214 98)`: CTA primaria, nav activa, selección, foco, enlaces y dato activo. Texto sobre gold: `rgb(12 13 10)`.
- Hover del botón primario: invierte a hueso (`bg-text text-bg`).

### Neutral
- **Ink** `rgb(8 9 8)`: fondo raíz. **Ink elevated** `rgb(13 15 13)`: inputs y zonas hundidas.
- **Panel** `rgb(18 21 18)`: cards y paneles. **Panel bright** `rgb(22 25 22)`: modales.
- **Bone** `rgb(244 246 238)`: texto principal. **Bone muted** `rgb(168 173 160)`: cuerpo secundario. **Bone subtle** `rgb(132 137 124)`: metadatos (≥4.5:1 sobre ink y paneles).
- **Rule** `rgb(48 53 46)`: filetes de 1 px.

### Secondary
- **Cobalt** `rgb(126 166 255)`: información y enlaces de apoyo; nunca compite con el oro como CTA.

### States
- **Mint** `rgb(94 214 164)` éxito, **Amber** `rgb(247 154 72)` aviso, **Coral** `rgb(255 122 122)` error/peligro.
- **Overlay** `rgb(0 0 0 / 0.72)` para scrims de modales y drawer.

## Typography

- **Display / titulares**: Bricolage Grotesque 700–800, tracking `-0.03em`. Hero de página 64 px (`leading-[0.92]`), auth 44–84 px con `clamp`, títulos de modal 28 px, paneles 24 px, cards 20–32 px.
- **Cifras**: Bricolage Grotesque 700 en KPIs (48 px) con `tabular-nums` en tablas y metadatos.
- **UI / cuerpo**: Manrope 400–700, 14–16 px, `leading-relaxed`; medida máxima 65–75 ch.
- **Datos / meta**: JetBrains Mono 500, 12 px; mayúsculas cortas 11 px con tracking `0.06em`.
- Escala: 11, 12, 13, 14, 16, 20, 24, 28, 32, 44, 48, 64 px (y displays `clamp` en auth/404). Máximo dos pesos por bloque.
- Fuentes self-hosted en `public/fonts`; no cargar fuentes externas.

## Layout

- App shell: sidebar fija de 248 px con filete derecho; topbar de 56 px; contenido centrado `max-w-[1320px]` con padding 20 px móvil y 40 px escritorio.
- Rejilla base de 4 px; secciones separadas 32 px (`space-y-8`); grupos internos 8–12 px.
- Builder a pantalla completa (`lg:h-dvh` desde 1024, scroll interno de página por debajo de 1280): cabecera, barra de pasos, toolbar de canvas y tres columnas (240 px, flexible, 324 px) en `xl`.
- Breakpoints: móvil <640, tablet 640–1024, escritorio ≥1024; el builder apila paneles por debajo de 1280.
- Auth: split screen 52/48 % en escritorio, formulario a 420 px; móvil una columna.

## Elevation & Depth

Superficie plana con jerarquía por contraste de grafito (`bg` → `elevated` → `surface` → `surface-solid`) y filetes de 1 px. Las cards no llevan sombra. Solo modales, drawer móvil y overlays usan `--shadow-overlay` neutra. Prohibidos glows de color, halos radiales, sombras duras y gradientes.

## Shapes

Radios contenidos: `4px` para etiquetas y números de paso, `8px` para botones, inputs, toggles y chips, `12px` para cards, modales y paneles; `999px` solo en spinners, avatares o indicadores circulares. El bloque de marca `L` es un cuadrado oro de 8 px de radio con la letra en tinta.

## Components

- **Button**: altura 36/40/44 px; primario oro con texto tinta, hover hueso; secundario panel con borde; ghost transparente con hover de hueso al 7 %; danger con borde y tinte coral. Foco: anillo oro `primary/60` + offset 2 px.
- **Card / panel**: `rounded-card border border-border bg-surface`, padding 20–32 px, sin sombra. Zonas separadas con `divide-y divide-border`.
- **Input / Select / Textarea**: fondo `elevated`, borde `border`, radio 8 px; hover borde oro/40; foco borde oro + anillo `primary/25`; error con borde coral y mensaje `role="alert"`.
- **Badge**: rectángulo 4 px, mono 11 px mayúsculas, borde y tinte del tono.
- **Modal**: panel `surface-solid` radio 12 px, título Bricolage 28 px, cabecera y pie con filetes, scrim `overlay`; `theme="darkroom"` se conserva para overlays abiertos desde el builder.
- **Sidebar**: marca oro + wordmark Bricolage; nav con iconos lucide; activo en bloque oro con texto tinta; usuario abajo con avatar cuadrado.
- **Tabs editoriales**: subrayado de 2 px; activo `border-primary text-primary`.
- **Tablas ledger**: contenedor panel radio 12 px; cabecera mono 11 px en mayúsculas sobre `elevated/60`; filas con filete; nombre en Bricolage 20 px; acciones fantasma.
- **Builder / `.darkroom`**: mismo tema oscuro global. Pasos y toggles activos en oro; lista de bloques activa con borde y tinte oro; canvas con `CornerMarks` alrededor del iframe blanco; toolbar inyectada en el iframe usa oro `#f6d662` y fondo `#080908`. La paleta de la landing usa una rejilla plana de swatches grandes de 2 columnas: borde de 1 px (oro al 60 % si está ajustado), etiqueta del rol, hex `tabular` en JetBrains Mono, copiar hex con feedback, punto oro y reset individual si hay override, y reset global en la cabecera; los colores dinámicos se pintan inline, el chrome usa solo tokens.
- **AuthShell**: panel izquierdo `elevated` con titular gigante y palabra clave en oro; formulario a la derecha sobre `bg`. Login, registro, verificación OTP (`/verify-email`), recuperación (`/forgot-password`) y nueva contraseña (`/reset-password`) comparten el shell y los tokens; el código OTP usa JetBrains Mono centrado con tracking amplio y la CTA primaria oro es la única señal de acción.

## Do's and Don'ts

- **Do** usar Bricolage Grotesque 700 para titulares y cifras grandes; Manrope para cuerpo; JetBrains Mono para datos y etiquetas.
- **Do** reservar el oro para acción, selección, foco y dato activo; un CTA oro por bloque visible.
- **Do** diseñar estados vacío, carga, error y éxito con el mismo cuidado que el estado feliz.
- **Do** usar tokens semánticos (`bg-bg`, `bg-surface`, `text-text`, `text-muted`, `border-border`, `bg-primary`, `text-on-primary`); nunca hex, HSL, `slate-*`, `sky-*` ni `white/*` en la app.
- **Don't** usar gradientes, glassmorphism, glows, halos radiales, sombras difusas decorativas ni sombras duras.
- **Don't** volver al look cyan/violeta, al papel claro ni a las fuentes serif editoriales.
- **Don't** poner etiquetas kicker en mayúsculas encima de títulos, numeración decorativa ni icon-tiles sobre encabezados.
- **Don't** anidar cards; usa filetes, espacio y tipografía.
- **Don't** usar emojis ni glifos Unicode como iconos; solo lucide con trazo consistente.
- **Don't** introducir fuentes fuera de Bricolage Grotesque, Manrope y JetBrains Mono.
