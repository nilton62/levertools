# Core Web Vitals

## Umbrales

| Métrica | Bueno | Necesita mejora | Pobre |
| --- | --- | --- | --- |
| LCP | ≤ 2.5 s | 2.5–4 s | > 4 s |
| INP | ≤ 200 ms | 200–500 ms | > 500 ms |
| CLS | ≤ 0.1 | 0.1–0.25 | > 0.25 |
| TTFB | ≤ 0.8 s | 0.8–1.8 s | > 1.8 s |

FCP y TBT son diagnósticas, no Core Web Vitals.

## LCP

El render del elemento más grande above the fold.

Causas típicas:

- TTFB alto o cache miss.
- CSS/JS que bloquean el render.
- Imagen hero pesada o sin dimensiones.
- Fuente que bloquea el texto.
- `loading="lazy"` en la imagen del LCP.
- El LCP se pinta tarde por hydration o JS.

Acciones:

- `fetchpriority="high"` + preload en la imagen hero.
- AVIF/WebP y tamaño correcto.
- Critical CSS y `defer` del JS no crítico.
- CDN y cache en el HTML.
- SSR/streaming si aplica.
- Nunca lazy en el hero.

## INP

Latencia entre una interacción y el siguiente paint.

Causas:

- Long tasks en el handler de click.
- Render costoso tras el evento.
- Hydration o JavaScript de terceros.
- Trabajo síncrono en `onChange`/`onScroll`.

Acciones:

- Divide tareas largas; cede al main thread.
- Mueve cálculo a Web Worker.
- Reduce trabajo en el handler; actualiza UI primero.
- `startTransition`/`useDeferredValue` para renders no urgentes.
- Debounce/throttle en inputs de alta frecuencia.

## CLS

Causas:

- Imágenes/videos sin dimensiones.
- Fuentes sin fallback o sin `font-display`.
- Banners, ads o embeds insertados arriba.
- Skeletons con altura distinta al contenido real.

Acciones:

- `width`/`height` o `aspect-ratio` en media.
- Reserva espacio para contenido dinámico.
- `font-display: swap` + métricas de fallback similares.
- No insertes contenido por encima del viewport.

## TTFB

Causas:

- Servidor lento o cold start.
- Cache miss.
- Consultas/DB lentas.
- Redirects encadenados.
- Falta de compresión.

Acciones:

- Cache de HTML en CDN.
- Reduce redirects.
- Compresión Brotli/gzip.
- Streaming SSR.
- Índices y cache de datos.

## Lab vs field

- **Lab**: Lighthouse, WebPageTest, DevTools. Reproducible, permite diagnosticar; no refleja usuarios reales.
- **Field**: RUM con `web-vitals`, p75 por ruta/dispositivo/país. Es la verdad de negocio.
- No optimices solo para el score de Lighthouse.

## Cómo medir

- Móvil de gama media y 4G; CPU 4× slowdown en DevTools.
- Reporta p75, no promedio.
- Segmenta por ruta y dispositivo.
- Compara baseline vs cambio con las mismas condiciones.

## Presupuesto mínimo

- LCP ≤ 2.5 s.
- INP ≤ 200 ms.
- CLS ≤ 0.1.
- TTFB ≤ 0.8 s.
