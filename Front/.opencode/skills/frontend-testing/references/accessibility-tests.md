# Tests de accesibilidad

## Qué automatizar

- Roles y nombres accesibles.
- Labels de formulario.
- Estados `aria-*`.
- Contraste no (se revisa aparte).
- Teclado y foco (parcial).

## Queries por rol

```ts
screen.getByRole("button", { name: "Guardar cambios" });
screen.getByRole("dialog", { name: "Nuevo proyecto" });
screen.getByRole("checkbox", { name: "Aceptar términos" });
```

- Si no encuentras el rol, puede ser un problema de semántica.
- Evita `getByTestId` para acciones accesibles.

## axe

```ts
import { axe } from "jest-axe";

it("no tiene violaciones básicas", async () => {
  const { container } = render(<LoginForm />);
  expect(await axe(container)).toHaveNoViolations();
});
```

- Úsalo como red, no como única prueba.
- Corrige las violaciones reales; no las desactives en masa.
- Revisa falsos positivos de componentes de terceros.

## Teclado

- Tab llega a todos los controles.
- Enter/Space activan.
- Escape cierra modales.
- El foco no se pierde al cerrar.
- No hay trampas de foco.

## Formularios

- Label asociado.
- Error con `aria-invalid` y `aria-describedby`.
- Mensaje anunciado.
- Campos obligatorios indicados.

## Contenido dinámico

- Toasts/errores con `aria-live`.
- Loading anunciado.
- No anunciar cada frame.

## Límites

- axe no detecta todo.
- El orden de foco y la comprensión requieren revisión manual.
- Prueba con lector de pantalla en flujos críticos.

## Anti-patrones

- `aria-label` para tapar un `div` clickeable.
- Tests a11y solo al final.
- Desactivar reglas sin justificar.
- Confundir contraste con accesibilidad completa.
