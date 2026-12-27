# Perfilado

## Herramientas

| Herramienta | Uso |
| --- | --- |
| Lighthouse / PageSpeed Insights | Baseline rápido y auditorías |
| WebPageTest | Red real, device, filmstrip, throttling |
| DevTools Performance | Long tasks, layout, paint, CPU |
| DevTools Coverage | JS/CSS sin usar |
| DevTools Memory | Leaks, allocations, heap |
| DevTools Network | Payload, waterfall, cache |
| React Profiler | Re-renders y coste por componente |
| `web-vitals` + RUM | Field data real |

## Flujo

1. Define la ruta y la métrica (LCP, INP, CLS o TTFB).
2. Graba baseline sin cambios.
3. Reproduce en las mismas condiciones (móvil, 4G, CPU slowdown).
4. Identifica el cuello: red, JS, render o runtime.
5. Cambia una cosa y vuelve a medir.
6. Documenta antes/después y el p75.

## Lighthouse

- Úsalo para diagnóstico, no como única verdad.
- Revisa LCP/INP/CLS, oportunidades y diagnostics.
- No persigas el score 100 a costa de UX.

## DevTools Performance

- Graba la interacción, no solo la carga.
- Busca long tasks, “Recalculate Style”, “Layout”, “Paint”.
- Mira el main thread y el tiempo por tarea.
- Usa CPU 4× slowdown y red 4G.

## Coverage

- Detecta JS/CSS que se carga y no se usa.
- Prioriza librerías grandes importadas completas.
- No elimines código necesario solo por el número de coverage.

## Memory

- Snapshot antes y después de abrir/cerrar una vista.
- Compara objetos retenidos.
- Busca listeners y nodos detached.

## React Profiler

- Graba interacciones lentas.
- Revisa componentes que re-renderizan y por qué.
- No memoices sin confirmar el coste.

## RUM

```ts
import { onCLS, onINP, onLCP, onTTFB } from "web-vitals";

onLCP((metric) => send("lcp", metric));
onINP((metric) => send("inp", metric));
onCLS((metric) => send("cls", metric));
onTTFB((metric) => send("ttfb", metric));
```

- Envía p75 por ruta y dispositivo.
- Segmenta por país y conexión.
- No envíes datos personales.

## Anti-patrones

- Medir una sola vez y concluir.
- Optimizar para desktop potente.
- Confundir menos renders con mejor performance.
- Ignorar third-party en el perfil.
- No comparar contra baseline.
