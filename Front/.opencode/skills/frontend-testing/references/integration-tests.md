# Tests de integración

## Objetivo

Probar la costura entre componentes, estado, router y datos. Es el nivel con mejor relación confianza/coste para flujos de UI.

## Qué montar

- Varios componentes reales.
- Providers reales (tema, i18n, query, auth).
- Router real o memory router.
- Red mockeada con MSW.

## Ejemplo

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/test/server";
import { App } from "@/app/App";

it("lista facturas y permite reintentar", async () => {
  server.use(
    http.get("/api/invoices", () =>
      HttpResponse.json([{ id: "1", number: "F-001" }]),
    ),
  );

  render(<App initialEntries={["/invoices"]} />);

  expect(await screen.findByText("F-001")).toBeInTheDocument();
});
```

## Casos clave

- Formulario completo: validación, submit, éxito y error.
- Fetching: loading, empty, error y retry.
- Navegación: link, redirect, back.
- Auth: sesión presente/ausente, rol, redirect.
- Estado compartido entre componentes.

## MSW

- Handlers por test para casos concretos.
- Handlers base en `setupTests`.
- No mockees el hook de datos; simula la API.
- Verifica el contrato real.

## Providers

- Si el provider es complejo, usa el real.
- Si es externo (Stripe, mapa), mockea el borde.
- No montes toda la app si no aporta.

## Cuándo bajar a component test

- El flujo es de un solo componente.
- El coste de montar providers no aporta confianza.
- El caso es puramente visual.

## Cuándo subir a E2E

- Hay backend real, cookies, redirects o terceros.
- El flujo cruza páginas y auth.
- Es un camino crítico de negocio.

## Anti-patrones

- Mockear todos los componentes hijos.
- Test de integración que no verifica datos.
- Depender de textos que cambian por copy.
- Montar la app entera para un botón.
