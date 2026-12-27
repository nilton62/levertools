# Tests de componentes

## Base

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

it("envía el formulario", async () => {
  const onSubmit = vi.fn();
  render(<LoginForm onSubmit={onSubmit} />);

  await userEvent.type(screen.getByLabelText("Email"), "ana@example.com");
  await userEvent.type(screen.getByLabelText("Contraseña"), "secreto-largo");
  await userEvent.click(screen.getByRole("button", { name: "Entrar" }));

  expect(onSubmit).toHaveBeenCalledWith({
    email: "ana@example.com",
    password: "secreto-largo",
  });
});
```

## Queries

Prioridad:

1. `getByRole`
2. `getByLabelText`
3. `getByText`
4. `getByTestId` (último)

- Usa `findBy*` para async.
- `queryBy*` solo para ausencia.
- Evita selectores CSS y `container.querySelector`.

## Interacciones

- `user-event` para click/type/keyboard.
- `await` siempre.
- No uses `fireEvent` salvo eventos no soportados.
- Prueba teclado cuando importa.

## Estados

Cubre:

- Default.
- Loading.
- Error.
- Empty.
- Disabled.
- Success.

No hace falta un test por variante visual; sí por comportamiento distinto.

## Props y variantes

- Prueba la variante que cambia comportamiento, no cada clase.
- Verifica `aria-*` cuando comunica estado.
- No asserts de estilos.

## Hooks

```tsx
import { renderHook, act } from "@testing-library/react";

const { result } = renderHook(() => useDisclosure());

act(() => result.current.open());

expect(result.current.isOpen).toBe(true);
```

- Testea la API pública.
- No testees el orden de `useState`.
- Usa `act` para actualizaciones.

## Providers

- Envuelve con los providers reales necesarios.
- Reutiliza un `renderWithProviders` si el repo lo tiene.
- No dupliques configuración en cada test.

## Snapshots

- Evítalos para árboles grandes.
- Útiles para serialización estable, no para UI completa.
- Revisa cada diff.

## Anti-patrones

- Testear estado interno.
- Mockear el componente bajo test.
- `getByTestId` para todo.
- `fireEvent` sin `await`.
- Tests que dependen del orden.
- Asserts de clases CSS.
