# Mocks y fixtures

## Regla

Mockea el borde (red, tiempo, storage, terceros), no la lógica que quieres probar.

## MSW

```ts
import { http, HttpResponse } from "msw";

export const invoiceHandlers = [
  http.get("/api/invoices", () =>
    HttpResponse.json([{ id: "1", number: "F-001", totalCents: 1200 }]),
  ),
  http.post("/api/invoices", async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ id: "2", ...body }, { status: 201 });
  }),
];
```

- Handlers base en `setupTests`.
- `server.use(...)` por test para error/empty/latencia.
- Refleja el contrato real.
- No mockees `fetch` a mano si MSW está disponible.

## Factories

```ts
function makeInvoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: crypto.randomUUID(),
    number: "F-001",
    totalCents: 1200,
    status: "draft",
    ...overrides,
  };
}
```

- Un builder por entidad.
- Defaults válidos.
- Overrides por test.
- Evita fixtures gigantes y compartidas.

## Datos deterministas

- Fechas fijas (`vi.setSystemTime`).
- IDs fijos o secuenciales.
- Sin `Math.random` en tests.
- Sin dependencia de zona horaria/locale del CI.

## Fake timers

- Solo si el tiempo es parte del comportamiento.
- Avanza con `vi.advanceTimersByTime`.
- Restaura timers al final.
- No mezcles fake timers con `waitFor` real sin cuidado.

## Módulos

- Mockea módulos externos (analytics, pago, mapa).
- No mockees el módulo bajo test.
- Prefiere inyección de dependencia a `vi.mock` cuando se pueda.
- Mantén el mock mínimo.

## Sobre-mockear

Señales:

- El test pasa aunque la app esté rota.
- Mockeas hooks internos.
- Reimplementas la lógica en el mock.
- El mock conoce demasiado del componente.

## Contratos

- Comparte tipos entre mock y app.
- Si cambia la API, el test debe fallar.
- Revisa handlers al cambiar el backend.

## Anti-patrones

- `vi.mock` de todo.
- Fixtures de 200 líneas.
- Datos aleatorios sin seed.
- Timers reales en tests lentos.
- Mocks que nunca se actualizan.
