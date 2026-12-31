# Checklist visual

Pasada rápida antes de entregar UI. Para la crítica completa usa `spectacular-ui/references/critique-checklist.md` e `impeccable`.

## Tokens

- [ ] Solo clases semánticas (`bg-bg`, `bg-surface`, `text-text`, `border-border`, `bg-primary`, `text-on-primary`…). Ningún `slate-*`, `sky-*`, `white/`, hex o HSL en la app.
- [ ] Mundo oscuro único; el builder y sus portales llevan `.darkroom` / `theme="darkroom"`.
- [ ] Sin gradientes, glass, glows, halos radiales ni sombras difusas decorativas.
- [ ] Radios 4/8/12 px; sin píldoras salvo avatares, spinners e indicadores.

## Tipografía

- [ ] Titulares y cifras grandes en Bricolage Grotesque 700; cuerpo en Manrope; datos en JetBrains Mono con `tabular-nums`.
- [ ] Sin fuentes externas, serif editorial ni Inter/Geist/Space Grotesk.
- [ ] Salto claro display → título → cuerpo → meta; sin texto funcional <11 px.
- [ ] Párrafos ≤75 ch; sin mayúsculas en frases largas; sin tracking amplio en cuerpo.

## Color y contraste

- [ ] Texto ≥4.5:1; texto grande y bordes de control ≥3:1; `text-subtle` solo en metadatos cortos.
- [ ] Un solo CTA oro por bloque visible; el oro no se usa como decoración masiva.
- [ ] Estados nunca solo por color (texto/icono); el oro no se confunde con warning ámbar.

## Componentes y estados

- [ ] Hover, focus-visible, disabled, loading, error, vacío y éxito definidos.
- [ ] Foco visible con anillo oro `primary/60` y offset `bg`; campos con borde y anillo oro.
- [ ] Sin cambios de layout en hover/focus (solo color, sombra, outline o transform).
- [ ] Modales con `aria-labelledby`, Escape, retorno de foco y scroll bloqueado.
- [ ] Sin cards anidadas ni icon-tiles sobre encabezados.

## Layout y responsive

- [ ] Revisado a 390, 768, 1024 y 1440 px; sin overflow horizontal.
- [ ] Contenido con padding lateral ≥16 px; builder apila paneles por debajo de 1280 y permite scroll.
- [ ] `prefers-reduced-motion` respetado.

## Verificación

- [ ] `npm run typecheck` y `npm run build` en `Front`.
- [ ] `npx impeccable detect` sobre los archivos tocados sin P0/P1.
- [ ] Render revisado con `impeccable shot` cuando sea posible.
