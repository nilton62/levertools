# Design tokens — Consola nocturna

Fuente normativa: `src/styles/theme.css` (`@theme`). Este documento es la referencia rápida.

## Superficies y texto

| Token | Valor | Uso | Contraste sobre `--color-bg` |
| --- | --- | --- | --- |
| `--color-bg` | `rgb(8 9 8)` | Fondo raíz (ink) | — |
| `--color-elevated` | `rgb(13 15 13)` | Inputs, zonas hundidas, hover sutil | — |
| `--color-surface` | `rgb(18 21 18)` | Cards y paneles | — |
| `--color-surface-solid` | `rgb(22 25 22)` | Modales | — |
| `--color-border` | `rgb(48 53 46)` | Filetes de 1 px | — |
| `--color-overlay` | `rgb(0 0 0 / 0.72)` | Scrim de modales/drawer | — |
| `--color-text` | `rgb(244 246 238)` | Texto principal (hueso) | ~17:1 |
| `--color-muted` | `rgb(168 173 160)` | Cuerpo secundario | ~8.3:1 |
| `--color-subtle` | `rgb(132 137 124)` | Metadatos (solo cortos) | ~5.2:1 |
| `--color-primary` | `rgb(246 214 98)` | Acción, selección, foco (oro claro) | ~13.5:1 |
| `--color-on-primary` | `rgb(12 13 10)` | Texto sobre oro | ~14:1 |
| `--color-accent` | `rgb(126 166 255)` | Información (cobalto) | ~8.3:1 |
| `--color-success` | `rgb(94 214 164)` | Éxito (menta) | ~11:1 |
| `--color-warning` | `rgb(247 154 72)` | Aviso (ámbar) | ~9.3:1 |
| `--color-danger` | `rgb(255 122 122)` | Error / destructivo (coral) | ~7.4:1 |

Clases Tailwind: `bg-bg`, `bg-elevated`, `bg-surface`, `bg-surface-solid`, `border-border`, `text-text`, `text-muted`, `text-subtle`, `text-primary`, `bg-primary`, `text-on-primary`, `text-accent`, `text-success`, `text-warning`, `text-danger`, `bg-overlay`.

**Mundo oscuro único**: no hay modo claro. `.darkroom` marca el builder y los overlays portados (`theme="darkroom"`), pero usa los mismos tokens globales.

## Tipografía

| Rol | Fuente | Tamaño / peso |
| --- | --- | --- |
| Hero auth | Bricolage Grotesque 700 | `clamp(3.25rem, 5.4vw, 5.25rem)`, `leading-[0.9]`, tracking `-0.03em` |
| Display (h1 página) | Bricolage Grotesque 700 | 44 px móvil / 64 px escritorio, `leading-[0.92]`, tracking `-0.03em` |
| Cifra KPI | Bricolage Grotesque 700 | 48 px, `leading-none`, `tabular-nums` |
| Título modal | Bricolage Grotesque 700 | 28 px / 1.05 |
| Título panel / integración | Bricolage Grotesque 700 | 24 px / 1.0 · 32 px / 1.0 |
| Cuerpo | Manrope 400–600 | 14–16 px / 1.55–1.6 |
| Label / ayuda | Manrope 500–600 | 13 px · 12 px |
| Meta / dato | JetBrains Mono 400–600 | 12 px; mayúsculas cortas 11 px con tracking `0.06em` |

Utilidades: `.font-display` aplica Bricolage Grotesque 700 y tracking `-0.03em`; `font-sans` es Manrope; `font-mono` es JetBrains Mono. Fuentes en `public/fonts` (variables, self-hosted). No uses serif editorial, Inter, Geist ni Space Grotesk.

## Radios, foco y sombras

- Etiquetas/números `4px`; controles `8px` (`--radius-control`); cards/modales/paneles `12px` (`--radius-card`).
- Anillo de foco: `ring-2 ring-primary/60 ring-offset-2 ring-offset-bg`; campos: `focus:border-primary focus:ring-2 focus:ring-primary/25`.
- Sombra: solo `shadow-[var(--shadow-overlay)]` en modales, drawer y overlays.
- Prohibidos: gradientes, glass, glows, halos radiales, sombras de color y sombras duras.

## Movimiento

Duraciones y easings en `microinteractions/assets/motion-tokens.css`. Entrada de página: `.rise-in` (460 ms ease-out, `translateY(10px)` + opacidad). `prefers-reduced-motion` desactiva animaciones globalmente en `theme.css`.
