# Checklist de performance — previa a entregar

## Medición

- [ ] Hay baseline antes del cambio.
- [ ] Se midió LCP, INP, CLS y TTFB.
- [ ] Se usó móvil de gama media y 4G.
- [ ] Se reporta p75, no un solo run.
- [ ] Se comparó antes/después en las mismas condiciones.

## Carga

- [ ] El bundle inicial no incluye dashboards/editores/charts innecesarios.
- [ ] Hay splitting por ruta y dynamic import en features pesadas.
- [ ] No hay barrels que rompan tree shaking.
- [ ] El CSS crítico está inline o priorizado.
- [ ] Las fuentes tienen subset, `woff2` y `font-display: swap`.
- [ ] Solo se preloadnea lo crítico.
- [ ] Los assets tienen hash y cache larga.
- [ ] Brotli/gzip y CDN activos.

## Imágenes

- [ ] AVIF/WebP y tamaño correcto.
- [ ] `srcset`/`sizes` cuando aplica.
- [ ] Dimensiones o `aspect-ratio`.
- [ ] Lazy solo bajo el fold.
- [ ] La imagen del LCP no es lazy y tiene `fetchpriority="high"`.

## Renderizado

- [ ] No hay long tasks > 50 ms en la ruta principal.
- [ ] No hay layout thrashing.
- [ ] Las animaciones usan `transform`/`opacity`.
- [ ] Listas grandes virtualizadas o paginadas.
- [ ] Eventos de alta frecuencia con debounce/throttle.
- [ ] Cálculo pesado en Web Worker cuando aplica.
- [ ] Hydration sin mismatch y sin hidratar estático.

## Runtime y recursos

- [ ] Listeners/timers/observers con cleanup.
- [ ] Fetch con `AbortController`.
- [ ] Sin fugas de memoria en sesiones largas.
- [ ] Polling pausado en background.
- [ ] Caches con límite o TTL.

## Terceros

- [ ] Ningún tercero bloquea el critical path.
- [ ] Analytics/chat cargan tras interacción o idle.
- [ ] Se midió su impacto.
- [ ] Limitados por entorno.

## CI

- [ ] Hay presupuesto de JS/CSS/imágenes/fuentes.
- [ ] Hay gate de CWV o Lighthouse CI.
- [ ] El PR muestra el diff de performance.
- [ ] El presupuesto está documentado y actualizado.

## Coherencia con otras skills

- [ ] La estética y tokens vienen de `frontend-design`.
- [ ] La adaptación responsive viene de `responsive-design`.
- [ ] El render de componentes React viene de `react-best-practices`.
- [ ] No se duplican reglas entre skills.
