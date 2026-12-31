# Optimización de carga

## JavaScript

- Splitting por ruta y por feature pesada.
- `dynamic import()` para editors, charts, mapas, modales grandes.
- Evita barrels (`index.ts` que reexporta todo): rompen tree shaking.
- Prefiere imports directos y `"sideEffects": false` cuando aplique.
- `defer` para scripts no críticos; `async` solo si no depende del orden.
- `modulepreload` para chunks necesarios en la navegación inicial.
- Revisa dependencias: un paquete de 200 KB para una función no se justifica.

## CSS

- Critical CSS inline para el above the fold.
- Elimina CSS no usado y librerías completas.
- Evita `@import` en cascada.
- Carga CSS no crítico de forma diferida si el pipeline lo permite.

## Fuentes

```css
@font-face {
  font-family: "Inter";
  src: url("/fonts/inter-subset.woff2") format("woff2");
  font-display: swap;
  font-weight: 400 700;
}
```

- Subset por idioma/caracteres usados.
- `woff2` y variable fonts cuando aporten.
- Preload solo de la fuente crítica (la del LCP).
- Self-host si el tercero añade latencia o privacidad.
- Evita FOIT; usa `swap` y métricas de fallback.

## Imágenes

```html
<img
  src="hero-1200.avif"
  width="1200"
  height="800"
  fetchpriority="high"
  alt="..."
/>
```

- `srcset`/`sizes` y markup responsive: ver `responsive-design`.
- AVIF/WebP con fallback si hace falta.
- Dimensiones o `aspect-ratio` para evitar CLS.
- Lazy solo bajo el fold; nunca en el LCP.
- `fetchpriority="high"` en la imagen principal.
- Comprime y sirve el tamaño correcto; no escales en CSS una imagen de 3000 px.

## Red y caché

```http
Cache-Control: public, max-age=31536000, immutable
```

- Assets con hash: cache larga e immutable.
- HTML: cache corta o `stale-while-revalidate`.
- Brotli/gzip habilitado.
- HTTP/2 o HTTP/3 y CDN.
- Reduce redirects y cookies en assets estáticos.
- No cachees respuestas autenticadas/sensibles; headers según `web-app-security`.

## Entrega

- SSR/SSG/ISR según el caso; no SSR para todo por defecto.
- Streaming SSR para acelerar el primer paint.
- Hydration selectiva o islas si el framework lo permite.
- Evita hidratar contenido estático.
- Precarga solo la siguiente ruta probable, no todas.

## Prioridad

1. TTFB y HTML.
2. CSS crítico y fuentes del LCP.
3. Imagen del LCP.
4. JS necesario para interacción.
5. Todo lo demás (diferido o bajo demanda).

## Anti-patrones

- Cargar una librería de UI completa por un componente.
- Precargar todas las rutas.
- Lazy en el hero.
- Fuentes de Google sin subset/preconnect.
- Terceros bloqueando el HTML.
