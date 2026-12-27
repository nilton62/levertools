# Testing en React

La estrategia, queries, user-event, hooks, estados, MSW, fixtures y flakiness están en `frontend-testing`. Aquí solo lo que cambia al testear React.

## Render y providers

- Usa `render` de RTL y `screen` para queries.
- Envuelve con los providers reales necesarios (router, tema, query, auth).
- Reutiliza un `renderWithProviders` local si existe.
- No montes toda la app para probar un componente.

## Error boundaries

- Prueba el fallback con un hijo que lanza.
- Verifica que el error se reporta.
- No uses error boundaries para errores de eventos.

## React 18/19

- `ref` como prop es React 19; en 18 usa `forwardRef`.
- StrictMode puede ejecutar efectos dos veces en dev; asegura cleanup.
- No dependas de efectos que solo corren una vez.

## Ejemplo

`assets/Button.test.tsx`. Para plantillas de componente, integración y E2E: `frontend-testing`.
