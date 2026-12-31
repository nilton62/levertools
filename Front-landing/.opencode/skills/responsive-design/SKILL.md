---
name: Responsive Design
description: Adapta interfaces SaaS a escritorio, tablet y móvil con mobile-first, breakpoints content-driven, layout fluido, container queries, navegación colapsable, tablas/formularios/modales responsive y pruebas por viewport. Úsala al diseñar o revisar la adaptación entre dispositivos.
---

# Responsive Design

Guía para que una misma interfaz funcione bien en escritorio, tablet y móvil sin duplicar pantallas. Define **cómo se adapta** el layout y los componentes; la estética viene de `frontend-design`, la intención de experiencia de `ui-ux-design` y el código de `react-best-practices`.

## Cuándo usar

- Definir breakpoints y comportamiento de layouts.
- Adaptar navegación, tablas, formularios, modales y dashboards.
- Revisar una pantalla en distintos viewports y dispositivos.
- No la uses para elegir colores/tokens (`frontend-design`) ni para escribir la lógica React (`react-best-practices`).

## Principios

- **Mobile-first**: estilos base para móvil y `min-width` para crecer.
- **Fluido antes que breakpoints**: `clamp()`, `minmax()`, `auto-fit`, porcentajes.
- **Breakpoints content-driven**: añade uno cuando el layout se rompe, no por nombre de dispositivo.
- **Sin scroll horizontal**: corrige el elemento que desborda, no lo ocultes.
- **Táctil primero en móvil**: targets 44–48 px y espacio entre acciones.
- **Hover opcional**: envuelve efectos hover en `@media (hover: hover)`.
- **Accesible a zoom**: 200 % sin pérdida de contenido ni scroll horizontal.
- **Una sola fuente de verdad**: los breakpoints viven en `references/breakpoints.md`.

## Escala de breakpoints

| Min-width | Objetivo | Notas |
| --- | --- | --- |
| `480px` | Móvil grande | Ajustes de densidad |
| `640px` | Móvil horizontal / tablet pequeña | 2 columnas simples |
| `768px` | Tablet | Sidebar colapsada, grids de 2 |
| `1024px` | Tablet landscape / laptop | Sidebar visible, grids de 3 |
| `1280px` | Desktop | Layout completo |
| `1440px+` | Wide | Limitar contenedor, no estirar |

No son rígidos: si el contenido se rompe en `910px`, añade ese breakpoint y documenta por qué.

Detalle en `references/breakpoints.md`.

## Layout fluido

- Contenedor con `max-width` y padding lateral; nunca `width: 100vw` (incluye scrollbar).
- Grids con `repeat(auto-fit, minmax(240px, 1fr))`.
- Tipografía con `clamp()`; spacing con `clamp()` en secciones grandes.
- `min-height` en vez de `height` fija.
- `min-width: 0` en hijos de flex/grid que deban truncar.
- `aspect-ratio` para media y skeletons.
- `dvh` para alturas de viewport móvil.

Detalle en `references/layout-patterns.md`.

## Container queries

- Media queries para la página; container queries para componentes reutilizables.
- Declara `container-type: inline-size` en el wrapper.
- Úsalas en cards, widgets de dashboard y tablas embebidas.
- No mezcles container y media query para la misma decisión.

## Adaptación por componente

- **Sidebar** → drawer por debajo de `1024px`; bottom nav si hay 3–5 destinos.
- **Tablas** → columnas prioritarias, cards o scroll con primera columna sticky.
- **Formularios** → una columna en móvil; inputs de 16 px para evitar zoom en iOS.
- **Modales** → bottom sheet en móvil, centrado en desktop.
- **Dashboards** → KPI 4→2→1; gráficos fluidos.
- **Imágenes** → `srcset`/`sizes`, `loading="lazy"`, `aspect-ratio`.

Detalle en `references/components.md` y `references/navigation.md`.

## Navegación responsive

- `< 768px`: bottom nav (3–5 destinos) o drawer; tabs scrollables.
- `768–1023px`: sidebar colapsada con iconos o drawer.
- `≥ 1024px`: sidebar persistente.
- Conserva el estado (filtros, tab, scroll) al cambiar de tamaño.
- El botón “atrás” y el foco deben seguir siendo predecibles.

## Testing

- Matriz: 320, 360, 390, 414, 768, 820, 1024, 1280, 1440, 1920.
- Portrait y landscape.
- Al menos un iOS y un Android reales.
- Zoom 200 % y texto ampliado.
- Red lenta y modo offline si aplica.
- Playwright (setup en `frontend-testing`) para viewports repetibles.

Detalle en `references/testing.md`.

## Anti-patrones

- `width: 100vw` con scrollbar visible.
- Alturas fijas que cortan contenido.
- Ocultar funciones clave solo en móvil.
- Hover como única forma de descubrir acciones.
- Tablas de 8 columnas sin estrategia móvil.
- Texto menor a 12 px o inputs menores a 16 px en iOS.
- Sidebar que salta de estado sin transición ni conserva contexto.
- Un breakpoint por cada dispositivo del mercado.

## Flujo de trabajo

1. Diseña primero móvil (320–390 px).
2. Crece a tablet (768 px) y desktop (1280 px).
3. Identifica dónde se rompe el contenido y ajusta el breakpoint.
4. Adapta navegación y componentes con las recetas.
5. Prueba la matriz de viewports y zoom.
6. Revisa `references/responsive-checklist.md`.

## Referencias

- `references/breakpoints.md`
- `references/layout-patterns.md`
- `references/components.md`
- `references/navigation.md`
- `references/testing.md`
- `references/responsive-checklist.md`
- `assets/breakpoints.css`
- `assets/page-recipes.md`
