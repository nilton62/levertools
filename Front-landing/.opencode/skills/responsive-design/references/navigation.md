# Navegación responsive

## Comportamiento por tamaño

| Viewport | Navegación global | Local |
| --- | --- | --- |
| `< 768px` | Bottom nav (3–5 destinos) o drawer | Tabs scrollables |
| `768–1023px` | Sidebar colapsada (iconos) o drawer | Tabs visibles |
| `≥ 1024px` | Sidebar persistente | Tabs/subnav completos |

La decisión de qué patrón usar es de `ui-ux-design`; aquí se define cómo se adapta.

## Sidebar → drawer

```css
.sidebar {
  width: 264px;
  flex-shrink: 0;
}

@media (max-width: 1023px) {
  .sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    transform: translateX(-100%);
    transition: transform 180ms ease;
    z-index: 40;
  }

  .sidebar[data-open="true"] {
    transform: translateX(0);
  }
}
```

- Botón de menú visible solo cuando el sidebar está oculto.
- Overlay con cierre por click y Escape.
- Atrapa el foco mientras está abierto.
- Conserva la sección activa al cerrar.

## Bottom nav

```css
.bottom-nav {
  position: fixed;
  inset: auto 0 0;
  display: grid;
  grid-auto-flow: column;
  padding-bottom: env(safe-area-inset-bottom);
}

@media (min-width: 768px) {
  .bottom-nav {
    display: none;
  }
}
```

- 3–5 destinos; no más.
- Icono + label corto.
- No la uses junto a un drawer como única navegación.
- Ocúltala al abrir teclado si tapa el input.

## Tabs scrollables

```css
.tabs {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
}

.tab {
  flex: 0 0 auto;
}
```

- Asegura que la tab activa sea visible al montar (`scrollIntoView`).
- No conviertas tabs en acordeón sin cambiar la semántica.

## Breadcrumbs

- Ocultos o truncados en móvil si la jerarquía ya se ve en el título.
- Nunca sustituyen al botón “atrás”.

## Búsqueda

- En móvil, icono que expande a pantalla completa.
- Resultados con estado empty y filtros claros.
- No escondas la búsqueda si es la acción principal del catálogo.

## Estado y transiciones

- Conserva filtros, tab activa y scroll al rotar o redimensionar.
- Evita re-montar la vista al cruzar un breakpoint.
- Transiciones de 150–250 ms; respeta `prefers-reduced-motion`.
- El botón “atrás” debe cerrar drawer/sheet antes de navegar.
- El diseño de las transiciones (duración/easing) está en `microinteractions`.

## Anti-patrones

- Sidebar y bottom nav visibles a la vez.
- Drawer sin overlay ni cierre por Escape.
- Bottom nav con 7 destinos.
- Tabs que desaparecen sin alternativa.
- Navegación distinta en cada breakpoint sin razón.
