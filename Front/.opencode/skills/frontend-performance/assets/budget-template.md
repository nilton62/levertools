# Plantilla de presupuesto

Ajusta los valores al producto. Lo importante es medir y aplicar el gate.

## Tabla de presupuesto

| Recurso / métrica | Límite | Medición |
| --- | --- | --- |
| JS inicial (gzip) | 170 KB | bundle analyzer |
| JS total por ruta | 300 KB | bundle analyzer |
| CSS inicial | 50 KB | bundle analyzer |
| Imagen hero | 200 KB | build/asset audit |
| Fuentes | 100 KB | build/asset audit |
| LCP p75 móvil | 2.5 s | RUM / Lighthouse CI |
| INP p75 | 200 ms | RUM |
| CLS | 0.1 | RUM / Lighthouse CI |
| TTFB p75 | 0.8 s | RUM |

## Lighthouse CI

```json
{
  "ci": {
    "assert": {
      "assertions": {
        "largest-contentful-paint": ["error", { "maxNumericValue": 2500 }],
        "cumulative-layout-shift": ["error", { "maxNumericValue": 0.1 }],
        "total-blocking-time": ["warn", { "maxNumericValue": 200 }]
      }
    }
  }
}
```

## size-limit

```json
{
  "size-limit": [
    {
      "name": "initial JS",
      "path": "dist/assets/index-*.js",
      "limit": "170 kB"
    },
    {
      "name": "CSS",
      "path": "dist/assets/index-*.css",
      "limit": "50 kB"
    }
  ]
}
```

## Reglas

- El presupuesto se acuerda con el equipo.
- Se mide en CI, no a mano una vez.
- Un fallo debe ser visible en el PR.
- Revisa el presupuesto al añadir features grandes.
- No sacrifiques accesibilidad o UX por el número.

## Documentación

Incluye en el README o en el PR:

- Qué se mide.
- Con qué herramienta.
- Dónde se ve el resultado.
- Cómo se actualiza el presupuesto.
