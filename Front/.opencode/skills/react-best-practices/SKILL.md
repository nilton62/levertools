---
name: React Senior Best Practices
description: Escribe React nivel senior con TypeScript, componentes reutilizables, hooks correctos, estado mínimo, rendimiento medido, tests de comportamiento y APIs de componentes bien diseñadas. Úsala al crear o refactorizar componentes, hooks, features y code reviews de React.
---

# React Senior Best Practices

Guía para escribir React mantenible con criterio senior: APIs pequeñas, estado mínimo, tipos estrictos, rendimiento medido y tests de comportamiento.

## Cuándo usar

- Crear o refactorizar componentes, hooks, features y layouts React.
- Diseñar componentes reutilizables o una librería interna de UI.
- Revisar un PR de React.
- No la uses para decidir la estética visual (usa `frontend-design`) ni para definir flujos, navegación o copy (usa `ui-ux-design`).
- Para adaptar layouts a escritorio, tablet y móvil, usa `responsive-design`.
- Para transiciones, feedback y estados animados, usa `microinteractions`.
- Para auth, sesiones, validación de seguridad y headers, usa `web-app-security`.

## Antes de codificar

1. Lee `package.json`: versión de React, framework (Next/Vite/Remix), gestor de paquetes y scripts.
2. Revisa config de lint, TypeScript, tests y estructura existente.
3. No impongas Next.js, Tailwind, Zustand, TanStack Query ni otra librería si el repo no las usa.
4. Si no hay comandos de verificación, pídelos o propón añadirlos; no los inventes.

## Principios

- Composición sobre configuración. Evita props booleanas que multiplican combinaciones.
- Deriva estado en render; `useEffect` solo para sincronizar con sistemas externos.
- Sin `any`. Variantes con uniones discriminadas; props públicas explícitas.
- Estado lo más cerca posible de quien lo usa; súbelo solo cuando se comparte.
- Accesibilidad y teclado como requisito.
- Nombres, abstracción y modularidad general: ver `clean-code`.

## Componentes reutilizables

- API mínima y predecible: `variant`, `size`, `tone` tipados.
- Controlled/uncontrolled: `value` + `defaultValue` + `onValueChange`.
- `ref` como prop (React 19); en React 18 usa `forwardRef`.
- Compound components con context para grupos (Tabs, Select, Dialog).
- Headless: lógica en un hook, presentación en el componente.
- Extiende props nativas (`ComponentPropsWithRef<'button'>`) en vez de redefinirlas.
- Documenta con un ejemplo o Storybook; no con JSDoc redundante.

Detalle en `references/component-api.md` y plantilla en `assets/Button.tsx`.

## Hooks y estado

- Respeta las reglas de hooks; no condiciones ni loops.
- Dependencias honestas de efectos; cleanup obligatorio.
- `useReducer` para transiciones complejas; `useState` para lo simple.
- No crees estado derivable.
- Custom hook = una responsabilidad y retorno estable.
- Context con valor memoizado y separación de contextos lectura/escritura.

Detalle en `references/hooks-and-state.md`.

## Rendimiento

- Mide antes de optimizar (React DevTools Profiler).
- `memo`/`useMemo`/`useCallback` solo con coste real o dependencia estable necesaria.
- Keys estables; nunca índice en listas reordenables.
- Para carga, bundles, Core Web Vitals y runtime de página, usa `frontend-performance`.

Detalle en `references/performance.md`.

## Datos y errores

- Implementa los estados definidos en `ui-ux-design`.
- Error boundaries para fallos de render; no para errores de eventos.
- No hagas fetch manual en `useEffect` si hay framework o query lib; si no, encapsúlalo en un hook con cancelación.
- Cancela o ignora respuestas obsoletas.

## Testing

- Un test por regla de negocio, no por línea.
- Estrategia, RTL, MSW, fixtures, integración, E2E y CI: ver `frontend-testing`.

Detalle de lo React-específico en `references/testing.md` y ejemplo en `assets/Button.test.tsx`.

## Anti-patrones

- `useEffect` para estado derivado.
- Índice como key en listas reordenables.
- Prop drilling profundo o contexto global para todo.
- Componentes gigantes con 15 props.
- Abstracciones prematuras y wrappers de una línea.
- `any`, `as` innecesario y tipos duplicados.
- Memoizar a ciegas.
- Estado global para estado local.

## Flujo de trabajo

1. Detectar stack y convenciones.
2. Definir la API del componente/hook antes de implementar.
3. Implementar con estados y accesibilidad.
4. Escribir tests de comportamiento.
5. Ejecutar lint, typecheck y tests del repo.
6. Revisar `references/code-review.md`.

## Referencias

- `references/component-api.md`
- `references/hooks-and-state.md`
- `references/performance.md`
- `references/testing.md`
- `references/code-review.md`
- `assets/Button.tsx`, `assets/Button.test.tsx`, `assets/Button.stories.tsx`
