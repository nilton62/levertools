# Testing de movimiento

Estrategia, tooling y CI: ver `frontend-testing`. Aquí solo las verificaciones de movimiento.

## Qué testear

- El estado final es correcto tras la interacción.
- La animación no bloquea clicks ni teclado.
- Con reduced motion, el estado sigue siendo comprensible.
- No hay saltos de layout por animaciones.
- Los toasts/errores se anuncian si aplica.

## Playwright

```ts
import { test, expect } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

test('el modal se abre sin movimiento', async ({ page }) => {
  await page.goto('/proyectos');
  await page.getByRole('button', { name: 'Nuevo proyecto' }).click();

  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
});
```

- Espera por rol/atributo, no por tiempo.
- No uses `waitForTimeout` para “dejar terminar” la animación.
- Prueba con y sin reduced motion.

## Tests de interacción

- Click → estado pressed/final.
- Toggle → `aria-checked` correcto.
- Guardar → loading y luego success/error.
- Toast → aparece, se anuncia y desaparece.
- Escape → cierra modal y devuelve foco.

## Regresión visual

- Solo si el repo ya la usa.
- Congela animaciones (`animations: 'disabled'` en Playwright) para evitar flakiness.
- No compares píxeles de una animación en curso.

## Performance

- Verifica que no hay long tasks al abrir modal/drawer.
- Revisa que las animaciones usan transform/opacity.
- Mide con CPU slowdown en móvil.
- Consulta `frontend-performance` para presupuestos.

## Accesibilidad

- `reducedMotion: 'reduce'` en Playwright.
- Navegación por teclado en todos los estados.
- Foco visible tras la animación.
- `aria-live` en confirmaciones y errores.

## Anti-patrones

- `sleep(500)` para esperar animaciones.
- Testear solo el frame inicial.
- Asumir que la animación siempre dura lo mismo.
- Ignorar reduced motion en CI.
