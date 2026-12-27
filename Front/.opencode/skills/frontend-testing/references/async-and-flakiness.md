# Async y flakiness

## Regla

Espera por condición, nunca por tiempo.

## Queries async

- `findBy*` cuando el elemento aparece.
- `waitFor` cuando la condición no es una query.
- `await` siempre con `user-event`.
- `queryBy*` solo para ausencia.

```ts
expect(await screen.findByText("F-001")).toBeInTheDocument();
await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
```

## Prohibido

```ts
await page.waitForTimeout(500); // no
```

- Los sleeps hacen tests lentos y flaky.
- Si necesitas esperar, espera un estado observable.

## Act

- RTL ya envuelve en `act`.
- Usa `act` manual solo en hooks o actualizaciones fuera de eventos.
- No silencies warnings de `act` con hacks.

## Timers

- Fake timers para debounce, polling y expiración.
- Avanza explícitamente.
- Restaura al final.
- No mezcles timeouts reales y fake sin control.

## Fechas y locale

- `vi.setSystemTime` con fecha fija.
- Fuerza locale/timezone en CI.
- No dependas del reloj de la máquina.

## Aislamiento

- Limpia DOM, mocks, storage y cookies.
- `afterEach` con `cleanup`, `server.resetHandlers`.
- Sin estado global entre tests.

## Flaky tests

1. Reproduce en local con `--repeat`.
2. Mira el trace/screenshot.
3. Identifica espera, dato compartido o timing.
4. Corrige la causa; no añadas retry.
5. Si el retry es de infraestructura, aísla y documenta.

## Paralelismo

- Tests independientes.
- Sin archivos/datos compartidos.
- Sin orden implícito.
- Sharding en CI.

## Performance de la suite

- Unit/component rápidos.
- E2E en paralelo y en CI.
- Cachea dependencias.
- No ejecutes E2E en cada commit local si es lento.

## Anti-patrones

- `waitForTimeout`.
- `setTimeout` en tests.
- Retries para tapar bugs.
- Tests que dependen del orden.
- Fechas del sistema.
- Estado compartido en módulos.
