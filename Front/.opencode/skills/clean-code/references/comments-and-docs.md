# Comentarios y documentación

## Regla

El código dice **qué** y **cómo**. El comentario dice **por qué**, **contexto** o **decisión**.

## Comentarios útiles

- Explican una decisión no obvia.
- Avisan de un efecto secundario.
- Enlazan a un issue, ADR o documentación externa.
- Aclaran una restricción del dominio.
- Marcan deuda con dueño y fecha.

```ts
// El proveedor redondea hacia arriba; replicamos su cálculo para no descuadrar facturas.
const total = Math.ceil(subtotalCents / 100) * 100;
```

## Comentarios inútiles

```ts
// Incrementa el contador
counter++;

// Devuelve el usuario
return user;
```

- Si el comentario repite el código, bórralo.
- Si necesitas un comentario para entender una función, renómbrala o divídela.

## Código comentado

- No lo dejes “por si acaso”.
- Está en git; recuperarlo es trivial.
- Si es una alternativa, documéntala en un issue o ADR.

## TODO / FIXME

```ts
// TODO(billing): validar moneda cuando exista multi-currency. Issue #142.
```

- Dueño o equipo.
- Issue o fecha.
- Sin TODO eterno sin contexto.

## JSDoc

- Solo en API pública o comportamiento no obvio.
- Documenta parámetros, retorno y excepciones.
- No repitas los tipos de TypeScript.
- No escribas JSDoc en funciones internas triviales.

```ts
/**
 * Cobra una factura. Es idempotente por `invoice.id`.
 * Lanza `PaymentDeclinedError` si el proveedor rechaza el cobro.
 */
export async function chargeInvoice(invoice: Invoice): Promise<Receipt> {}
```

## ADR

Documenta decisiones que son caras de revertir:

- Contexto.
- Decisión.
- Alternativas.
- Consecuencias.

Ubicación típica: `docs/adr/0001-elegir-cola.md`.

## README

- Qué es el proyecto.
- Cómo instalarlo y ejecutarlo.
- Variables de entorno.
- Tests y comandos.
- No repitas la estructura de archivos completa.

## Documentación cercana

- Prefiere docs junto al código que wikis desactualizadas.
- Si un módulo es complejo, deja un README corto en su carpeta.

## Anti-patrones

- Comentarios que mienten por falta de actualización.
- `// eslint-disable` sin explicación.
- Bloques de código comentado.
- JSDoc que repite el nombre de la función.
- Documentación de arquitectura solo en la cabeza de alguien.
