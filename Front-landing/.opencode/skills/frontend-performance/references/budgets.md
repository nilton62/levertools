# Presupuestos de performance

## Qué presupuestar

- JS por ruta (inicial y total).
- CSS por ruta.
- Imágenes y fuentes.
- Terceros.
- LCP, INP, CLS y TTFB.

## Ejemplo

| Recurso | Presupuesto inicial |
| --- | --- |
| JS inicial (gzip) | ≤ 170 KB |
| JS total por ruta | ≤ 300 KB |
| CSS inicial | ≤ 50 KB |
| Imagen hero | ≤ 200 KB |
| Fuentes | ≤ 100 KB |
| LCP (p75 móvil) | ≤ 2.5 s |
| INP (p75) | ≤ 200 ms |
| CLS | ≤ 0.1 |

Ajusta según el producto; lo importante es que exista y se mida.

## En CI

- Lighthouse CI para métricas y presupuestos.
- `size-limit` o bundlesize para bundles.
- Comentario en el PR con el diff.
- Falla el build si se supera el límite acordado.
- Revisa el presupuesto al añadir una feature grande.

## Reglas

- El presupuesto se acuerda con el equipo, no se impone desde una herramienta.
- Mide p75, no un run aislado.
- Un presupuesto sin gate se olvida.
- Revisa trimestralmente si sigue siendo realista.
- No sacrifiques accesibilidad o UX por cumplir un número.

## Cuándo subirlo

- Nueva funcionalidad que lo justifica.
- Cambio de framework o librería base.
- Requisito de negocio documentado.

## Cuándo bajarlo

- Deuda acumulada.
- Mejora demostrada.
- Dependencia eliminada.

## Anti-patrones

- Presupuesto que nadie mira.
- Gate que falla por ruido y se ignora.
- Medir solo desktop.
- Optimizar KB sin mirar main thread.
