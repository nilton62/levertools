# Checklist de crítica visual

Aplica esta pasada antes de declarar terminada cualquier pantalla. Corrige en orden P0 → P1 → P2.

## P0 — Rompe uso o accesibilidad

- [ ] Contraste ≥4.5:1 en cuerpo, labels, placeholders, tablas y metadatos; ≥3:1 en texto grande y bordes de controles.
- [ ] Foco visible en todos los controles (teclado); `aria-current`, `aria-pressed`, `role="alert"`, `role="status"` correctos.
- [ ] Sin overflow horizontal en 390 px; sin texto cortado ni superpuesto; targets táctiles ≥36 px.
- [ ] Errores en español con causa y recuperación; botones deshabilitados durante envíos.
- [ ] `prefers-reduced-motion` respetado; sin animaciones en bucle decorativas.

## P1 — Rompe la identidad o la jerarquía

- [ ] Un solo foco visual por pantalla; el ojo entra por el titular grotesco y llega a la acción oro sin competencia.
- [ ] Sin colores hardcodeados (`slate-*`, `sky-*`, `white/`, hex); todo por tokens semánticos.
- [ ] Sin gradientes (texto, fondo, borde), glass, glows, halos radiales ni sombras difusas en filas.
- [ ] El oro no se usa como decoración masiva: solo acción, selección, foco, enlaces y énfasis puntual.
- [ ] Sin kicker/eyebrow encima de títulos, sin numeración decorativa, sin icon-tiles sobre encabezados.
- [ ] Sin cards anidadas: usa filetes, espacio y tipografía.
- [ ] Titulares y cifras en Bricolage Grotesque 700; cuerpo Manrope; datos JetBrains Mono; sin serif editorial ni fuentes del sistema como voz de display.
- [ ] Jerarquía con salto claro; sin tamaños funcionales <11 px (objetivo 12–14 px).
- [ ] Medida de párrafo ≤75 ch; títulos con `text-balance` cuando envuelven.
- [ ] El builder y los portales abiertos desde él conservan `.darkroom` / `theme="darkroom"`.

## P2 — Pulido

- [ ] Espaciado rítmico: más aire arriba de un título que abajo; grupos relacionados juntos.
- [ ] Hover/focus sin saltos de layout; transiciones 120–180 ms ease-out.
- [ ] Números y URLs en mono con `tabular-nums`; mayúsculas solo en etiquetas cortas.
- [ ] Estados vacío/carga/error con el mismo cuidado que el estado feliz; skeletons sin saltos.
- [ ] Copy de controles nombra la acción; sin jerga técnica innecesaria; sin em dashes saturados.
- [ ] Responsive comprobado a 390, 768, 1024 y 1440; el builder apila paneles antes de 1280 con scroll.

## Verificación automática

- `npx impeccable detect <archivos tocados>` — reglas: `.opencode/skills/impeccable/scripts/impeccable.cmd detect --list-rules`.
- `npx impeccable detect http://localhost:5173/<ruta>` con el dev server levantado para reglas de render (contraste, texto pequeño, overflow).
- `impeccable shot <url> --viewport 1440x900,390x844` para revisar capturas reales.
- `npm run typecheck` y `npm run build` en `Front`.
