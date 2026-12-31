# Breakpoints

## Orden de decisión

1. ¿Puede resolverse con layout fluido? (`clamp`, `minmax`, `auto-fit`)
2. ¿Puede resolverse con container query?
3. Solo entonces añade un breakpoint de página.

## Escala

| Min-width | Uso típico | Cambios habituales |
| --- | --- | --- |
| `480px` | Móvil grande | Densidad, 2 columnas simples |
| `640px` | Móvil horizontal / tablet pequeña | Grid de 2, tabs |
| `768px` | Tablet | Sidebar colapsada, grid 2–3 |
| `1024px` | Laptop / tablet landscape | Sidebar visible, grid 3–4 |
| `1280px` | Desktop | Layout completo |
| `1440px+` | Wide | Limitar contenedor, más aire |

## Mobile-first

```css
/* Base: móvil */
.card-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: 1fr;
}

@media (min-width: 640px) {
  .card-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1024px) {
  .card-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
```

No uses `max-width` en cascada salvo para correcciones puntuales; mezclar ambos sin criterio genera deuda.

## Content-driven

- Añade un breakpoint cuando el contenido se rompe, no cuando lo dice un dispositivo.
- Documenta el motivo: “910px: la tabla de 6 columnas deja de caber”.
- Evita breakpoints < 320 px y > 1920 px salvo requisito real.

## Media vs container

- **Media query**: layout de página, navegación global, orientación.
- **Container query**: componente reutilizable que debe adaptarse a su slot.

```css
.widget-wrapper {
  container-type: inline-size;
}

@container (min-width: 420px) {
  .widget {
    grid-template-columns: 1fr 1fr;
  }
}
```

## CSS vars en media queries

Las custom properties no funcionan dentro de `@media`. Usa valores literales o `@custom-media` con PostCSS.

## Errores comunes

- Breakpoints distintos en cada archivo.
- `max-width` y `min-width` mezclados sin criterio.
- Un breakpoint por dispositivo concreto (iPhone 14, iPad Air…).
- Cambiar layout y navegación en el mismo breakpoint sin necesidad.
- Ocultar contenido en móvil en vez de reorganizarlo.
