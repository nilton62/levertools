# ADR 0001 — Stack del frontend

## Estado

Aceptado.

## Contexto

Levertools necesita una SPA de producto con builder visual, buen DX y despliegue simple. El backend se conectará más adelante; ahora solo se implementa interfaz con datos mock.

## Decisión

- **React** última estable.
- **Vite** última estable.
- **TypeScript** `strict`.
- **Tailwind CSS v4** con `@tailwindcss/vite`.
- **React Router** para rutas.
- **TanStack Query** para estado asíncrono y caché.
- **MSW** para API mock en desarrollo y tests.
- **React Hook Form + Zod** para formularios y validación.
- **@dnd-kit** para drag and drop del builder.
- **lucide-react** para iconos.
- **clsx + tailwind-merge + class-variance-authority** para componentes.
- **Vitest + RTL + Playwright + axe** para calidad.

## Alternativas consideradas

- Next.js: potente, pero el MVP es una SPA sin SSR y el backend es separado.
- Tailwind v3: estable, pero v4 simplifica el tema con CSS variables.
- TanStack Router: tipado fuerte, pero React Router es suficiente y más conocido.
- Zustand/Redux: no se justifican todavía; Query + estado local cubren el MVP.

## Consecuencias

- El builder y las pantallas se implementan como SPA.
- Los tokens de las skills se mapean a `@theme` de Tailwind.
- MSW permite probar estados reales sin backend.
- Si el producto necesita SSR/SEO de landing pages, se evaluará Next.js o un renderer aparte.

## Referencias

- `docs/design/design-system/tokens.md`
- `.opencode/skills/react-best-practices/`
- `.opencode/skills/frontend-design/`
