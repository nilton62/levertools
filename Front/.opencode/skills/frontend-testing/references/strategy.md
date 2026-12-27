# Estrategia de testing

## Modelo

| Nivel | Confianza | Coste | Velocidad | Uso |
| --- | --- | --- | --- | --- |
| Unit | Media | Bajo | Rápido | Lógica pura, utils, reducers |
| Component | Alta | Bajo/medio | Rápido | UI aislada, eventos, estados |
| Integration | Alta | Medio | Medio | Varios componentes + red mockeada |
| E2E | Muy alta | Alto | Lento | Recorridos críticos |

La forma ideal suele ser un “trofeo”: base amplia de component/integration, poca unit pura y pocos E2E.

## Qué testear

- Reglas de negocio.
- Comportamiento visible para el usuario.
- Estados definidos en `ui-ux-design` (loading, empty, error, success, sin permiso).
- Permisos y roles.
- Contratos con la API (forma de datos).

## Qué no testear

- Implementación interna.
- Nombres de funciones/estado.
- Estilos y clases CSS.
- Librerías de terceros.
- Cada línea para llegar a 100 %.

## Riesgo primero

1. ¿Qué rompe el negocio si falla?
2. ¿Qué cambia con frecuencia?
3. ¿Qué ha fallado antes?
4. ¿Qué es caro de probar manualmente?

Empieza por ahí, no por el archivo más fácil.

## Nombres

- `debería ...` o `muestra/oculta ...` en lenguaje de usuario.
- Un test = una regla.
- Evita `test1`, `works`, `happy path` sin contexto.

## Estructura

Arrange / Act / Assert o Given / When / Then.

```ts
it("muestra error y permite reintentar", async () => {
  // Arrange
  server.use(errorHandler);

  // Act
  render(<InvoiceList />);

  // Assert
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});
```

## Aislamiento

- Cada test crea su estado.
- Sin dependencia de orden.
- Limpia mocks, timers, storage y DOM.
- Datos deterministas.

## Contratos

- Los mocks deben reflejar la API real.
- Si la API cambia, el test debe fallar.
- Comparte tipos entre mock y app cuando se pueda.

## Cuándo no escribir un test

- Código que va a desaparecer.
- Configuración trivial.
- Caso imposible por tipos.
- Cuando el coste supera el riesgo.

## Métricas

- La suite debe ser rápida y estable.
- Un test flaky es peor que no tenerlo.
- Cobertura alta no implica calidad.
