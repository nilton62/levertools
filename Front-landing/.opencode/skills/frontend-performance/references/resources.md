# Consumo de recursos

## Memoria

- Revisa fugas con DevTools Memory (heap snapshots y allocation timeline).
- Patrones típicos: listeners sin remover, timers, observers, suscripciones, caches globales.
- Evita retener nodos DOM detached en arrays/mapas.
- Limita caches de imágenes/datos; usa LRU o TTL.
- Cierra conexiones (WebSocket, SSE) al salir de la vista.

## Listeners y timers

```ts
useEffect(() => {
  const controller = new AbortController();
  window.addEventListener("resize", onResize, { signal: controller.signal });

  const id = setInterval(tick, 1000);

  return () => {
    controller.abort();
    clearInterval(id);
  };
}, [onResize, tick]);
```

- `addEventListener` siempre con cleanup (o `signal`).
- `setInterval` con `clearInterval`.
- `requestAnimationFrame` cancelado con `cancelAnimationFrame`.
- `IntersectionObserver`/`ResizeObserver` con `disconnect()`.

## Fetch y navegación

- `AbortController` en cada fetch cancelable.
- Cancela al desmontar o cambiar de ruta.
- Evita respuestas obsoletas actualizando estado.
- No dejes polling activo en background.

## CPU y batería

- Pausa polling/animaciones con `visibilitychange`.
- Evita animaciones infinitas en pestañas ocultas.
- Reduce frecuencia de actualizaciones en tiempo real.
- No uses `setInterval` de 10 ms para relojes o contadores.

## Peso por ruta

- Mide JS/CSS/imágenes transferidos por ruta.
- Revisa dependencias importadas solo para un caso.
- Evita cargar dashboards, editores y charts en el bundle inicial.
- Audita imágenes y fuentes duplicadas.

## Sesiones largas

- Prueba con muchas filas, notificaciones y navegación repetida.
- Verifica que la memoria no crece sin límite.
- Revisa listeners acumulados al abrir/cerrar modales.
- Comprueba que las suscripciones se cancelan al cambiar de cuenta.

## Herramientas

- DevTools Memory: snapshots, comparison, allocation.
- DevTools Performance: CPU y main thread.
- DevTools Network: payload por ruta.
- `performance.memory` solo como referencia (no estándar).

## Anti-patrones

- Suscripción global que nunca se cancela.
- Cache de respuestas sin invalidación.
- Guardar componentes/nodos en un store.
- Polling cada segundo en todas las pestañas.
- Animaciones de fondo permanentes.
