# Recetas de página

## Dashboard

- **Móvil**: KPIs en 1 columna, gráficos a ancho completo, sidebar en drawer, filtros en sheet.
- **Tablet**: KPIs en 2 columnas, gráficos 2 por fila, sidebar colapsada.
- **Desktop**: KPIs en 4 columnas, sidebar persistente, gráficos y tabla en grid de 12.

```css
.dashboard {
  display: grid;
  gap: 16px;
  grid-template-columns: 1fr;
}

@media (min-width: 768px) {
  .dashboard {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .dashboard {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
```

## Settings

- **Móvil**: navegación de secciones como tabs scrollables; formulario en 1 columna; submit sticky al fondo.
- **Tablet**: formulario en 1–2 columnas.
- **Desktop**: nav lateral de settings + contenido `max-width: 720px`.

## Auth

- **Móvil**: card a ancho completo con padding 16–20 px; sin sidebar.
- **Tablet/desktop**: card centrada `max-width: 400–440px`.
- Evita imágenes laterales que empujen el formulario fuera del viewport.
- Inputs de 16 px y botón a ancho completo en móvil.
- Flujo seguro (cookies, CSRF, redirects): ver `web-app-security`.

## Página con tabla

- **Móvil**: columnas prioritarias + cards o scroll horizontal con primera columna sticky.
- **Tablet**: oculta columnas secundarias; acciones en menú `⋯`.
- **Desktop**: tabla completa con header sticky.
- Mantén la acción principal visible en todos los tamaños.

## Landing

- **Móvil**: una columna, hero con `clamp`, CTAs apilados a ancho completo, imágenes debajo del texto.
- **Tablet**: 2 columnas para features; hero centrado.
- **Desktop**: hero 2 columnas, features en 3, contenedor `max-width: 1280px`.
- No uses `100vh` para el hero en móvil; usa `min-height` con `dvh`.

## Drawer / menú móvil

- Botón de menú visible solo `< 1024px`.
- Overlay + foco atrapado + cierre con Escape.
- Conserva la sección activa y el scroll al cerrar.
- No montes dos navegaciones globales a la vez.

## Formulario multi-paso

- **Móvil**: un paso por pantalla, progreso compacto, botones a ancho completo.
- **Tablet**: dos columnas solo para campos cortos.
- **Desktop**: card centrada o dos columnas con resumen lateral.
- Conserva datos al cambiar de tamaño.
