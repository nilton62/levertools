# Checklist responsive — previa a entregar

## Global

- [ ] No hay scroll horizontal en ningún ancho de 320 a 1920 px.
- [ ] El contenedor tiene `max-width` y padding lateral.
- [ ] No hay `width: 100vw` ni `height: 100vh` problemáticos.
- [ ] El texto no baja de 12 px; el cuerpo no baja de 14 px.
- [ ] Los inputs tienen 16 px en móvil para evitar zoom en iOS.
- [ ] Los targets táctiles miden ≥ 44 px.

## Layout

- [ ] Grids usan `auto-fit`/`minmax` o breakpoints justificados.
- [ ] No hay columnas fijas que desborden en móvil.
- [ ] Los hijos de flex/grid tienen `min-width: 0` cuando truncan.
- [ ] Se usa `min-height`, no `height` fija.
- [ ] Media y skeletons reservan espacio (`aspect-ratio`).
- [ ] Se respetan safe areas en navegación fija.

## Navegación

- [ ] `< 768px`: bottom nav o drawer funcional.
- [ ] `768–1023px`: sidebar colapsada o drawer.
- [ ] `≥ 1024px`: sidebar persistente.
- [ ] Solo hay una navegación global visible a la vez.
- [ ] Drawer cierra con overlay, Escape y botón atrás.
- [ ] Tabs scrollables mantienen la tab activa visible.
- [ ] El estado (filtros, tab, scroll) se conserva al redimensionar.

## Componentes

- [ ] Tablas tienen estrategia móvil (columnas, scroll o cards).
- [ ] Formularios pasan a una columna en móvil.
- [ ] Modales se convierten en sheet o caben en `100dvh`.
- [ ] KPIs pasan de 4 a 2 a 1 columnas.
- [ ] Charts son legibles y no dependen del hover.
- [ ] Toolbars usan wrap o menú de overflow.
- [ ] Toasts no tapan la navegación.

## Imágenes y media

- [ ] `srcset`/`sizes` cargan el tamaño adecuado.
- [ ] `loading="lazy"` en imágenes fuera del viewport inicial.
- [ ] `aspect-ratio` evita layout shift.
- [ ] Video/iframe respetan ancho y proporción.

## Testing

- [ ] Probado en 320, 360, 390, 414, 768, 820, 1024, 1280, 1440 y 1920 px.
- [ ] Portrait y landscape.
- [ ] Al menos un iOS y un Android reales.
- [ ] Zoom 200 % y texto ampliado sin pérdida.
- [ ] Red lenta revisada.
- [ ] Teclado y foco correctos en todos los breakpoints.
- [ ] Playwright (o el runner del repo) cubre ausencia de scroll horizontal.

## Coherencia con otras skills

- [ ] Los colores y tokens vienen de `frontend-design`.
- [ ] Los flujos, estados y copy vienen de `ui-ux-design`.
- [ ] La implementación sigue `react-best-practices`.
- [ ] Los breakpoints de esta skill son la única fuente de verdad.
