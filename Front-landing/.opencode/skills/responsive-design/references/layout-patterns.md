# Patrones de layout

## Contenedor

```css
.container {
  width: min(100% - 32px, 1280px);
  margin-inline: auto;
}

@media (min-width: 1024px) {
  .container {
    width: min(100% - 64px, 1280px);
  }
}
```

- Nunca `width: 100vw`: incluye la scrollbar y provoca scroll horizontal.
- Padding lateral como mínimo 16 px en móvil.

## Grid fluido

```css
.card-grid {
  display: grid;
  gap: clamp(12px, 2vw, 24px);
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
}
```

- `auto-fit` + `minmax` evita breakpoints para cards.
- `min(100%, 260px)` evita desborde en pantallas de 280 px.

## Flex con wrap

```css
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
```

- Usa `flex-wrap` antes de esconder acciones.
- `margin-left: auto` para separar el grupo de acciones.

## Truncado seguro

```css
.flex-child {
  min-width: 0;
}

.truncate {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

- Sin `min-width: 0`, los hijos de flex/grid no se encogen y desbordan.

## Tipografía fluida

```css
:root {
  --text-base: clamp(0.875rem, 0.8rem + 0.35vw, 1rem);
  --text-lg: clamp(1.125rem, 1rem + 0.6vw, 1.5rem);
  --text-hero: clamp(2rem, 1.4rem + 3vw, 3rem);
}
```

- No reduzcas el cuerpo por debajo de 14 px.
- Evita `vw` solo para texto: siempre con `clamp`.

## Alturas

```css
.page {
  min-height: 100dvh;
}

.hero {
  min-height: min(720px, 100dvh);
}
```

- `dvh` evita el salto de la barra del navegador móvil.
- No uses `height: 100vh` en layouts con contenido variable.

## Media y skeletons

```css
.thumb {
  aspect-ratio: 16 / 9;
  width: 100%;
  object-fit: cover;
}

.skeleton {
  aspect-ratio: 16 / 9;
  border-radius: 12px;
}
```

- Reserva espacio para evitar layout shift.

## Safe areas

```css
.bottom-nav {
  padding-bottom: calc(8px + env(safe-area-inset-bottom));
}
```

- Necesario en iOS con notch y en apps tipo PWA.

## Sticky

```css
.table thead th {
  position: sticky;
  top: 0;
  background: var(--surface-solid);
  z-index: 1;
}
```

- En scroll horizontal, la primera columna puede ser `sticky left: 0`.
- Verifica que el sticky no tape el header.

## Imágenes

```html
<img
  src="thumb-640.jpg"
  srcset="thumb-480.jpg 480w, thumb-800.jpg 800w, thumb-1200.jpg 1200w"
  sizes="(min-width: 1024px) 33vw, 100vw"
  loading="lazy"
  alt="..."
/>
```

- Formatos (AVIF/WebP), compresión y prioridad del LCP: ver `frontend-performance`.

## Anti-patrones

- `height: 100vh` en móvil.
- Grids con columnas fijas en px.
- `overflow-x: hidden` en `body` para “arreglar” un desborde real.
- `position: absolute` para layout principal.
- Media queries para componentes que ya podrían usar container queries.
