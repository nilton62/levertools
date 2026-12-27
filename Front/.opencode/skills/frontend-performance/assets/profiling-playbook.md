# Playbook de perfilado

## 1. Preparar

- Ruta y métrica objetivo (LCP, INP, CLS o TTFB).
- Condiciones: móvil gama media, 4G, CPU 4× slowdown.
- Baseline guardado (captura, JSON de Lighthouse o video).

## 2. Carga inicial

- DevTools Network: waterfall, tamaño, cache, prioridad.
- Lighthouse: LCP y oportunidades.
- WebPageTest: filmstrip y red real.
- Identifica: TTFB, CSS/JS bloqueante, imagen hero, fuentes.

## 3. Interacción

- DevTools Performance: graba click/scroll/teclado.
- Busca long tasks > 50 ms y trabajo en main thread.
- React Profiler: componentes que re-renderizan.
- Identifica: handler pesado, render costoso, hydration o tercero.

## 4. Runtime

- Memory: snapshot antes/después de abrir/cerrar.
- Performance: CPU sostenida, animaciones, polling.
- Revisa listeners y timers acumulados.

## 5. Aislar

- Cambia una variable a la vez.
- Desactiva terceros para medir su impacto.
- Compara con la misma red/CPU.
- Documenta hipótesis y resultado.

## 6. Verificar

- Re-mide lab y field.
- Compara p75.
- Añade presupuesto/gate.
- Deja nota en el PR con antes/después.

## 7. Evitar regresiones

- Lighthouse CI o size-limit en CI.
- Revisión de bundle en PRs grandes.
- RUM con alertas por ruta.
- Revisión trimestral de presupuestos.

## Atajos

- LCP malo → empieza por TTFB, CSS/JS bloqueante e imagen hero.
- INP malo → busca long tasks en handlers y terceros.
- CLS malo → media sin dimensiones y contenido insertado arriba.
- Memoria creciente → listeners, timers y caches sin límite.
