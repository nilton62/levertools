# Componentes responsive

## Tablas

Estrategias, de menor a mayor complejidad:

### 1. Columnas prioritarias

Oculta columnas secundarias en móvil y muéstralas desde `768px`.

```css
.table .col-secondary {
  display: none;
}

@media (min-width: 768px) {
  .table .col-secondary {
    display: table-cell;
  }
}
```

### 2. Scroll horizontal controlado

```css
.table-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.table-scroll table {
  min-width: 720px;
}
```

- Añade una pista visual de que se puede desplazar.
- Mantén la primera columna sticky si identifica la fila.

### 3. Cards en móvil

Convierte cada fila en una card con label + valor. Úsalo cuando la tabla es la vista principal y hay muchas columnas.

- No dupliques markup sin necesidad; usa el mismo dato.
- Mantén la acción principal accesible en cada card.

## Formularios

```css
.form-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: 1fr;
}

@media (min-width: 768px) {
  .form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.input {
  font-size: 16px; /* evita zoom automático en iOS */
}
```

- Una columna en móvil; dos solo para campos cortos y relacionados.
- Labels visibles y errores junto al campo.
- Botón de submit a ancho completo en móvil.
- No uses `placeholder` como label.

## Modales y sheets

- `< 640px`: bottom sheet a ancho completo, con handle y cierre por gesto/Escape.
- `≥ 640px`: modal centrado con `max-width`.
- Respeta `max-height: 90dvh` y permite scroll interno.
- Mantén foco atrapado y devuelve el foco al cerrar.

```css
.dialog {
  width: min(480px, 100%);
  max-height: 90dvh;
  overflow-y: auto;
}

@media (max-width: 639px) {
  .dialog {
    width: 100%;
    margin-top: auto;
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }
}
```

## Cards y KPIs

```css
.kpi-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
}
```

- Desktop 4, tablet 2, móvil 1.
- No reduzcas el texto del KPI; reordena.

## Tabs

```css
.tabs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
}

.tabs::-webkit-scrollbar {
  display: none;
}
```

- Scroll horizontal con hint visual; no envuelvas a dos filas si rompe la semántica.
- Mantén la tab activa visible al cargar.

## Toolbars

- `flex-wrap` y grupos: primario, secundario, overflow `⋯`.
- En móvil, la acción principal puede ser un botón flotante o sticky.
- No escondas acciones críticas solo por falta de espacio.

## Charts

- Contenedor con `aspect-ratio` o altura en `clamp`.
- Ejes y leyendas legibles en móvil; considera versión simplificada.
- No dependas del hover: muestra valores al tocar.

## Paginación

- Desktop: números + anterior/siguiente.
- Móvil: anterior/siguiente + “página X de Y”.
- Evita listas horizontales de 20 botones.

## Toasts

- Móvil: ancho completo menos márgenes, arriba o abajo según safe area.
- Desktop: esquina inferior derecha con `max-width`.
- No tapes la navegación principal.

## Nota de performance

Formatos de imagen, compresión, lazy loading y prioridad del LCP se definen en `frontend-performance`.
