# Manejo de errores

## Principios

- Falla rápido y con contexto.
- Captura solo lo que puedes manejar.
- No silencies errores.
- Distingue error esperado de bug.
- Conserva la causa original.

## Errores tipados

```ts
export class PaymentDeclinedError extends Error {
  constructor(
    message: string,
    readonly code: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "PaymentDeclinedError";
  }
}
```

- Código estable para la UI y logs.
- Mensaje para humanos.
- `cause` para el error original.

## No silenciar

Mal:

```ts
try {
  await save();
} catch (error) {
  console.log(error);
}
```

Bien:

```ts
try {
  await save();
} catch (error) {
  logger.error({ err: error, invoiceId }, "No se pudo guardar la factura");
  throw new SaveInvoiceError("No se pudo guardar la factura", { cause: error });
}
```

## Bordes

- **API**: valida entrada, traduce error de dominio a HTTP.
- **UI**: muestra mensaje accionable, no stack.
- **Logger**: registra detalle sin PII ni tokens.
- **Job/cola**: decide reintento vs descarte.

## Result vs throw

- `throw` para lo excepcional y lo que no puede continuar.
- `Result<T, E>` para errores esperados que el caller debe manejar.
- No mezcles ambos en la misma capa sin criterio.
- No uses `null` para representar error si necesitas motivo.

## Errores esperados

- Validación de formulario.
- 404 de recurso.
- Conflicto de versión.
- Permiso denegado.

Estos suelen mapearse a UI, no a un crash.

## Errores inesperados

- Bug de código.
- Timeout de dependencia.
- Estado inconsistente.

Estos van a logs con contexto y a un error boundary si aplica.

## Reintentos y timeouts

- Timeout explícito en red.
- Reintenta solo operaciones idempotentes.
- Backoff con jitter.
- No reintentes errores 4xx de validación.

## Mensajes

- Usuario: qué pasó y qué hacer.
- Log: contexto técnico.
- Nunca devuelvas stack, SQL ni rutas internas.
- No incluyas tokens, passwords ni PII.

## Anti-patrones

- `catch {}`.
- `catch (e) { console.log(e) }`.
- Lanzar strings (`throw "error"`).
- Perder `cause`.
- Convertir todo en `Error` genérico sin código.
- Mostrar el error técnico al usuario.
- Reintentar todo sin límite.
