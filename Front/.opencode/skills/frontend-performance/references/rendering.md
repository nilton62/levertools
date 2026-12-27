# Renderizado

## Main thread

- Una tarea > 50 ms es un long task y bloquea interacción.
- Divide trabajo en tareas pequeñas y cede con `setTimeout(0)`, `scheduler.yield()` o `requestIdleCallback`.
- No hagas cálculo pesado en el primer render.
- Mide con DevTools Performance y busca tareas largas y “Recalculate Style/Layout”.

## Layout thrashing

Mal:

```js
for (const el of elements) {
  el.style.width = `${el.offsetWidth + 10}px`; // read + write en loop
}
```

Bien:

```js
const widths = elements.map((el) => el.offsetWidth);
elements.forEach((el, i) => {
  el.style.width = `${widths[i] + 10}px`;
});
```

- Agrupa lecturas y luego escrituras.
- Evita `getBoundingClientRect()` dentro de loops de escritura.

## Animaciones

El diseño (duración, easing, estados y reduced motion) está en `microinteractions`. Aquí solo el costo:

- Anima `transform`/`opacity`; evita propiedades que disparen layout o paint.
- `will-change` solo durante la animación.
- Evita animaciones por fila en listas largas.
- Mide long tasks y paint con DevTools Performance.

## Listas y tablas grandes

- Virtualiza cuando hay cientos/miles de filas.
- Pagina o carga incremental si el DOM no es el cuello.
- Evita cálculos por fila en el render; prepara los datos antes.
- Keys estables; no índices en listas reordenables.

## Eventos de alta frecuencia

- Debounce en búsqueda; throttle en scroll/resize.
- Usa `passive: true` en scroll/touch cuando no llames a `preventDefault`.
- No actualices estado en cada evento si puedes agrupar.

## Web Workers

- Mueve parsing, cifrado, cálculos grandes o procesamiento de imágenes.
- Transfiere datos con `postMessage` y `Transferable`.
- No uses workers para tareas triviales (coste de arranque).

## React concurrente

- `startTransition` para actualizaciones no urgentes.
- `useDeferredValue` para resultados de búsqueda o listas costosas.
- Suspense para carga diferida, no como spinner global.
- Evita re-montar componentes al cambiar de breakpoint o ruta.

## Hydration

- Minimiza el árbol hidratado; lo estático no necesita JS.
- Evita mismatch entre servidor y cliente (fechas, `Math.random`, `window`).
- No leas `localStorage` en el primer render sin guard.
- Mide el costo de hydration con Performance.

## Medición

- DevTools Performance: long tasks, layout, paint.
- React Profiler: componentes que re-renderizan y por qué.
- `PerformanceObserver` para long tasks y `event` timing.
- No confundas pocos renders con buena performance: mide tiempo real.

## Anti-patrones

- `useEffect` que dispara estado y provoca cascada de renders.
- Contexto global que cambia en cada tecla.
- `JSON.parse(JSON.stringify())` para clonar.
- Animaciones con layout properties.
- Re-renderizar toda la tabla al escribir en un filtro.
