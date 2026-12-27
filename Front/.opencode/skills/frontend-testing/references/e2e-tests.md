# Tests E2E y de funcionalidades

## Qué cubrir

Pocos recorridos, los que rompen el negocio:

- Registro/login/logout.
- CRUD principal.
- Checkout/pago.
- Permisos y roles.
- Onboarding/activación.
- Recuperación de contraseña.

## Playwright

```ts
import { test, expect } from "@playwright/test";

test.describe("facturación", () => {
  test.use({ storageState: "playwright/.auth/user.json" });

  test("cambia de plan", async ({ page }) => {
    await page.goto("/billing");
    await page.getByRole("button", { name: "Cambiar plan" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Plan Pro" }).click();

    await expect(page.getByRole("status")).toHaveText("Plan actualizado");
    await expect(page.getByText("Plan Pro")).toBeVisible();
  });
});
```

## Selectores

- `getByRole`, `getByLabel`, `getByText`.
- Evita CSS/XPath y `nth-child`.
- Añade `data-testid` solo cuando no hay alternativa accesible.
- Los tests E2E deben usar los mismos roles que un usuario.

## Auth

- Crea `storageState` una vez y reutilízalo.
- No hagas login por UI en cada test salvo que sea el flujo a probar.
- Rota usuarios de test por rol.

## Datos

- Fixtures deterministas.
- Crea datos por API o seed, no por UI, si es posible.
- Limpia o aísla por tenant/test.
- No dependas de datos de producción.

## Red

- `page.route` para estados de error si no hay backend de test.
- No mockees todo: el valor de E2E es la integración real.
- Prueba al menos un error de red.

## Paralelización

- Tests independientes.
- Sin estado compartido.
- Sharding en CI si la suite crece.

## Diagnóstico

```ts
use: {
  trace: "on-first-retry",
  screenshot: "only-on-failure",
  video: "retain-on-failure",
}
```

- Revisa el trace antes de añadir retries.
- Un flaky E2E suele ser espera mal hecha o datos compartidos.

## CI

- Servidor de test levantado o preview.
- Variables de entorno de test.
- Artefactos en fallo.
- Timeout razonable.

## Anti-patrones

- E2E para cada variante visual.
- Login por UI en cada test.
- Selectores CSS frágiles.
- `waitForTimeout`.
- Datos compartidos entre tests.
- Retries para tapar bugs.
