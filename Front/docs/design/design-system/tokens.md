# Tokens

Identidad visual vigente: **"Consola nocturna"** (ver [`DESIGN.md`](../../../DESIGN.md)). Fuente de verdad en código: `src/styles/theme.css`.

- Tokens de color, tipografía y radios: `src/styles/theme.css` (`@theme`).
- Referencia rápida: `.opencode/skills/frontend-design/assets/tokens.css`.
- Movimiento: `.opencode/skills/microinteractions/assets/motion-tokens.css`.

## Reglas

- Mundo oscuro único: negro grafito, paneles apenas elevados y texto hueso. El builder y la vista previa comparten los mismos tokens globales (`.darkroom` se conserva como marcador semántico).
- Todos los colores en `rgb()`/`rgb(... / alpha)`; sin hex, HSL ni nombres de color en tokens.
- Solo clases semánticas en componentes (`bg-bg`, `bg-elevated`, `bg-surface`, `bg-surface-solid`, `text-text`, `text-muted`, `text-subtle`, `border-border`, `bg-primary`, `text-on-primary`, `text-accent`, estados). Prohibidos `slate-*`, `sky-*`, `white/*` y colores hardcodeados.
- Prohibidos gradientes, glassmorphism, glows, halos radiales y sombras difusas decorativas.
- Un solo acento de acción: **oro claro**. El hover del botón primario invierte a hueso.
- Radios: etiquetas 4 px, controles 8 px, cards/modales/paneles 12 px.
- No hardcodear colores en componentes.

## Color

| Token | Valor | Uso | Contraste sobre `--color-bg` |
| --- | --- | --- | --- |
| `--color-bg` | `rgb(8 9 8)` | Fondo raíz (ink) | — |
| `--color-elevated` | `rgb(13 15 13)` | Inputs, zonas hundidas, hover sutil | — |
| `--color-surface` | `rgb(18 21 18)` | Cards y paneles | — |
| `--color-surface-solid` | `rgb(22 25 22)` | Modales | — |
| `--color-border` | `rgb(48 53 46)` | Filetes de 1 px | — |
| `--color-overlay` | `rgb(0 0 0 / 0.72)` | Scrim de modales y drawer | — |
| `--color-text` | `rgb(244 246 238)` | Texto principal (hueso) | ~17:1 |
| `--color-muted` | `rgb(168 173 160)` | Texto secundario | ~8.3:1 |
| `--color-subtle` | `rgb(132 137 124)` | Metadatos y placeholders | ~5.2:1 |
| `--color-primary` | `rgb(246 214 98)` | Acción, selección, foco, enlaces (oro claro) | ~13.5:1 |
| `--color-on-primary` | `rgb(12 13 10)` | Texto sobre oro | ~14:1 |
| `--color-accent` | `rgb(126 166 255)` | Información (cobalto) | ~8.3:1 |
| `--color-success` | `rgb(94 214 164)` | Éxito (menta) | ~11:1 |
| `--color-warning` | `rgb(247 154 72)` | Aviso (ámbar) | ~9.3:1 |
| `--color-danger` | `rgb(255 122 122)` | Error / destructivo (coral) | ~7.4:1 |

## Tipografía

Fuentes self-hosted en `public/fonts` (WOFF2 variables, `font-display: swap`):

- **Bricolage Grotesque** — titulares y cifras grandes, peso 700 (`.font-display`, tracking `-0.03em`).
- **Manrope** — interfaz, cuerpo y labels (400–700).
- **JetBrains Mono** — metadatos, slugs, URLs, código y datos numéricos (400–600).

Escala: 11 (etiquetas cortas), 12, 13, 14, 16, 20, 24, 28, 32, 44, 48, 64 px (y `clamp` en hero de auth y 404). Display de página 44/64 px con `leading-[0.92]`; KPI 48 px; modal 28 px; cuerpo 14–16 px con `leading-relaxed`; metadatos mono 12 px con `tabular-nums`. Nunca texto funcional por debajo de 11 px.

## Tailwind v4 (`@theme`)

```css
@theme {
  --color-bg: rgb(8 9 8);
  --color-elevated: rgb(13 15 13);
  --color-surface: rgb(18 21 18);
  --color-surface-solid: rgb(22 25 22);
  --color-border: rgb(48 53 46);
  --color-text: rgb(244 246 238);
  --color-muted: rgb(168 173 160);
  --color-subtle: rgb(132 137 124);
  --color-primary: rgb(246 214 98);
  --color-on-primary: rgb(12 13 10);
  --color-overlay: rgb(0 0 0 / 0.72);
  --color-accent: rgb(126 166 255);
  --color-success: rgb(94 214 164);
  --color-warning: rgb(247 154 72);
  --color-danger: rgb(255 122 122);
  --font-sans: "Manrope", system-ui, -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  --radius-card: 12px;
  --radius-control: 8px;
}
```

`.font-display` es una utilidad propia que aplica `--font-display` (Bricolage Grotesque), peso 700 y tracking `-0.03em`.

Uso: `bg-bg`, `bg-elevated`, `bg-surface`, `bg-surface-solid`, `text-text`, `text-muted`, `text-subtle`, `text-primary`, `bg-primary`, `text-on-primary`, `border-border`, `text-accent`, `bg-overlay`, etc.

## Espaciado, radios y sombras

- Escala 4/8 px: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- Radios: etiquetas/números 4 px, controles 8 px (`--radius-control`), cards/modales/paneles 12 px (`--radius-card`). Sin píldoras salvo avatares, spinners e indicadores.
- Alturas de control: sm 36 px, md 40 px, lg 44 px.
- Única sombra: `--shadow-overlay` en modales, drawer móvil y overlays. Cards planas con filete de 1 px.

## Movimiento

- Entrada de página `.rise-in`: 460 ms `cubic-bezier(0.16, 1, 0.3, 1)` (`translateY(10px)` + opacidad).
- Transiciones de interacción: 120–180 ms ease-out (ver `microinteractions`).
- `prefers-reduced-motion` desactiva animaciones y transiciones en `theme.css`.

## Contraste

- Texto normal ≥ 4.5:1; grande ≥ 3:1; bordes de control ≥ 3:1.
- No usar `--color-subtle` en párrafos.
- No gris sobre fondos de color: usa el tono del estado.
- El oro (`--color-primary`) se reserva a acción, selección, foco, enlaces y énfasis puntual; no lo uses como fondo de grandes superficies.
- Verificar el foco visible (`ring-primary/60` + `ring-offset-bg`) sobre cada superficie.
