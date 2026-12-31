# Nombres

## Principio

Un nombre debe responder: qué es, para qué sirve y cómo se usa, sin abrir el archivo.

## Reglas

- Revela intención: `remainingAttempts`, no `n`.
- Usa el vocabulario del dominio: `invoice`, `tenant`, `subscription`.
- Booleanos: `isActive`, `hasAccess`, `canDelete`, `shouldRetry`.
- Unidades en el nombre: `timeoutMs`, `sizeBytes`, `priceCents`.
- Funciones con verbo: `calculateTotal`, `fetchUser`, `assertValid`.
- Evita abreviaturas crípticas (`usr`, `cfg`, `mgr`) salvo convención fuerte.
- Evita ruido: `data`, `info`, `manager`, `helper`, `utils`, `temp`.
- Mismo concepto, mismo nombre en todo el repo.
- Sin nombres que mientan: `userList` que contiene un mapa.

## Convenciones

| Elemento | Convención |
| --- | --- |
| Variable/función | `camelCase` |
| Tipo/interfaz/componente | `PascalCase` |
| Constante global | `UPPER_SNAKE_CASE` |
| Archivo de componente | `PascalCase.tsx` |
| Archivo de utilidad | `kebab-case.ts` |
| Hook | `useSomething` |
| Evento | `onSomething` / `handleSomething` |

## Funciones

- `get` vs `fetch`: `get` es síncrono/local; `fetch` implica red.
- `load` para preparar datos; `save`/`persist` para escribir.
- `is/has/can/should` para predicados.
- `assert` para lanzar si no se cumple.
- Evita `handle` en funciones que no son handlers.

## Ejemplos

Mal:

```ts
const d = new Date();
const u = users.filter((x) => x.a);
function proc(i: Item) {}
```

Bien:

```ts
const createdAt = new Date();
const activeUsers = users.filter((user) => user.isActive);
function processInvoice(invoice: Invoice) {}
```

## Nombres de archivos y módulos

- Un concepto por archivo.
- El nombre del archivo debe coincidir con su export principal.
- Evita `index.ts` con lógica; solo reexporta si es API pública.
- `utils.ts` es una señal de cajón de sastre; divídelo.

## Anti-patrones

- Nombres de una letra fuera de bucles/matemáticas.
- `temp`, `foo`, `bar`, `data2`.
- Booleanos sin prefijo (`active` en vez de `isActive`).
- Nombres que incluyen el tipo (`userObject`, `stringName`).
- Cambiar el nombre de un concepto en cada capa.
