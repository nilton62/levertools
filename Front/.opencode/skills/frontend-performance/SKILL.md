---
name: Frontend Performance
description: Optimiza carga, renderizado y consumo de recursos en frontends SaaS con Core Web Vitals (LCP, INP, CLS), bundles, fuentes, imágenes, caché, hydration, long tasks, memoria y presupuestos en CI. Úsala para medir, diagnosticar y reducir latencia y peso.
---

# Frontend Performance

Guía para mejorar velocidad real y percibida: carga inicial, renderizado, interacción y consumo de recursos. La estética es de `frontend-design`, la adaptación de `responsive-design` y el render de componentes React de `react-best-practices`.

## Cuándo usar

- Mejorar Core Web Vitals (LCP, INP, CLS) o TTFB.
- Reducir bundles, fuentes, imágenes, CSS o terceros.
- Diagnosticar long tasks, jank, memory leaks o CPU alta.
- Definir presupuestos de performance y gates en CI.
- No la uses para decidir colores/tokens (`frontend-design`) ni para diseñar flujos (`ui-ux-design`).

## Regla base

No optimices sin medir:

1. Define la métrica y el usuario/dispositivo objetivo.
2. Graba baseline (lab y field si hay RUM).
3. Perfila y elige el cuello real.
4. Cambia una cosa.
5. Re-mide y compara p75, no un único run.
6. Añade un presupuesto para evitar regresiones.

## Métricas

| Métrica | Bueno | Necesita mejora | Pobre |
| --- | --- | --- | --- |
| LCP | ≤ 2.5 s | 2.5–4 s | > 4 s |
| INP | ≤ 200 ms | 200–500 ms | > 500 ms |
| CLS | ≤ 0.1 | 0.1–0.25 | > 0.25 |
| TTFB | ≤ 0.8 s | 0.8–1.8 s | > 1.8 s |

- Field (RUM) manda; lab (Lighthouse) sirve para diagnosticar.
- Mide en móvil de gama media y red 4G.
- Reporta p75, no promedio.

Detalle en `references/core-web-vitals.md`.

## Carga

- **JS**: splitting por ruta, evitar barrels, `dynamic import` para libs pesadas, `defer`/`modulepreload`, tree shaking.
- **CSS**: critical CSS, eliminar bloqueantes, purgar, evitar importar librerías enteras.
- **Fuentes**: subset, `font-display: swap`, preload de la fuente del LCP, variable fonts, self-host.
- **Imágenes**: AVIF/WebP, dimensiones explícitas, lazy bajo el fold y `fetchpriority="high"` en el LCP; `srcset`/`sizes` en `responsive-design`.
- **Red**: Brotli/gzip, HTTP/2-3, CDN, hash + cache immutable, `stale-while-revalidate`.
- **Entrega**: SSR/SSG/streaming, hydration selectiva, evitar hidratar lo que no es interactivo.

Detalle en `references/loading.md`.

## Renderizado

- Long tasks < 50 ms; cede al main thread.
- Evita layout thrashing: no mezcles lecturas y escrituras de DOM.
- Animaciones: propiedades compositor-friendly y diseño en `microinteractions`; aquí solo el costo.
- Virtualiza listas grandes; debounce/throttle eventos de alta frecuencia.
- Web Workers para cálculo pesado; `startTransition`/`useDeferredValue` en React.
- Cuidado con hydration mismatch y componentes que se re-montan.

Detalle en `references/rendering.md`.

## Consumo de recursos

- Limpia listeners, timers, intervalos, observers y suscripciones.
- Usa `AbortController` en fetch y cancela al desmontar/navegar.
- Evita caches sin límite y retención de DOM/objetos.
- Pausa polling y animaciones en background (`visibilitychange`).
- Revisa CPU y memoria en sesiones largas y con muchas filas.

Detalle en `references/resources.md`.

## Terceros

- Analytics, tag managers, chat, A/B y widgets cargan después del critical path.
- Self-host o `delay` cuando sea posible; mide su costo con y sin ellos.
- No cargues un SDK completo por una función.
- Revisa `document.write`, scripts sincrónicos y bloqueantes.

Detalle en `references/third-party.md`.

## Perfilado

- Lighthouse / PageSpeed Insights para baseline.
- WebPageTest para red y dispositivo real.
- DevTools: Performance (long tasks), Coverage (JS/CSS sin usar), Memory (leaks), Network (payload).
- React Profiler para re-renders.
- `web-vitals` + RUM para field data.

Detalle en `references/profiling.md` y `assets/profiling-playbook.md`.

## Presupuestos

- Define límites de JS/CSS/imágenes/fuentes y de LCP/INP/CLS.
- Aplícalos en CI (Lighthouse CI, `size-limit`, bundlesize).
- Falla el build ante regresiones acordadas.
- Revisa el presupuesto al cambiar de framework o feature grande.

Detalle en `references/budgets.md` y `assets/budget-template.md`.

## Anti-patrones

- Optimizar sin baseline.
- `loading="lazy"` en la imagen del LCP.
- Precargar todo “por si acaso”.
- Barrels/índices que impiden tree shaking.
- Fuentes sin subset ni `font-display`.
- Terceros en el critical path.
- `will-change` permanente.
- Listeners/timers sin cleanup.
- Medir en desktop potente y asumir que aplica a móvil.

## Flujo de trabajo

1. Definir métrica y baseline.
2. Perfilar con la herramienta adecuada.
3. Atacar el cuello principal (red, JS, render o runtime).
4. Verificar con lab y field.
5. Añadir presupuesto y documentar.
6. Revisar `references/performance-checklist.md`.

## Referencias

- `references/core-web-vitals.md`
- `references/loading.md`
- `references/rendering.md`
- `references/resources.md`
- `references/third-party.md`
- `references/profiling.md`
- `references/budgets.md`
- `references/performance-checklist.md`
- `assets/budget-template.md`
- `assets/profiling-playbook.md`
