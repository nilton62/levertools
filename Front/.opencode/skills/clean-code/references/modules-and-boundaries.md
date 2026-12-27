# Módulos y límites

## Objetivo

Que cada módulo tenga una responsabilidad clara, una API pública pequeña y dependencias en una sola dirección.

## Estructura

```text
src/
├── features/
│   ├── billing/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── api/
│   │   ├── types.ts
│   │   └── index.ts
│   └── projects/
├── shared/
│   ├── ui/
│   ├── lib/
│   └── types/
└── app/
```

- `features/*` agrupa por dominio.
- `shared/*` no importa features.
- Las features no se importan entre sí; comparte en `shared` o compón en `app`.
- `app/*` orquesta.

## API pública

```ts
// features/billing/index.ts
export { InvoiceTable } from "./components/InvoiceTable";
export type { Invoice } from "./types";
```

- Exporta solo lo que otros necesitan.
- Evita `export *`.
- El resto queda interno.
- Un barrel con lógica es una trampa; solo reexporta.

## Dependencias

- Dirección: `app → features → shared`.
- Sin ciclos.
- Sin imports profundos que salten la API pública.
- `import/no-cycle` y `dependency-cruiser` ayudan.

## Tamaño

- Archivo: ~200–300 líneas como señal, no ley.
- Función: ~20–30 líneas.
- Módulo: una responsabilidad.
- Si un archivo tiene varios exports no relacionados, divide.

## Cohesión

- Lo que cambia junto vive junto.
- Coloca tests, tipos y estilos cerca del componente.
- Evita carpetas `utils/`, `helpers/`, `misc/` sin dominio.

## Bordes

- Parsea datos externos en el borde (API, URL, storage, formularios).
- El dominio trabaja con tipos ya validados.
- No propagues `unknown` ni JSON crudo por la app.
- Los adaptadores traducen entre API y dominio.

## Profundidad

- Evita más de 3–4 niveles de carpetas.
- Evita saltos `../../../`.
- Configura alias (`@/features/...`) si el repo lo usa.

## Anti-patrones

- `utils.ts` con 40 funciones sin relación.
- Feature que importa otra feature y crea un ciclo.
- `index.ts` que exporta todo y oculta dependencias.
- Capas `services/`, `managers/`, `helpers/` sin responsabilidad real.
- Módulo que conoce detalles de UI y de DB a la vez.
