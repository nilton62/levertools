# Funciones

## Reglas

- Pequeñas: apunta a ≤ 20–30 líneas.
- Una sola cosa: si el nombre necesita “y”, probablemente son dos.
- Máximo 3 parámetros; usa un objeto para más.
- Sin flags booleanos que cambien el comportamiento.
- Máximo 3 niveles de anidación.
- Efectos secundarios explícitos; prioriza pureza.
- Retorno consistente (siempre valor o siempre void, no a veces).

## Guard clauses

Mal:

```ts
function getDiscount(user: User | null) {
  if (user) {
    if (user.isActive) {
      if (user.plan === "pro") {
        return 0.2;
      } else {
        return 0.1;
      }
    } else {
      return 0;
    }
  } else {
    return 0;
  }
}
```

Bien:

```ts
function getDiscount(user: User | null): number {
  if (!user || !user.isActive) return 0;
  return user.plan === "pro" ? 0.2 : 0.1;
}
```

## Parámetros

Mal:

```ts
function createUser(name: string, email: string, role: string, active: boolean) {}
```

Bien:

```ts
type CreateUserInput = {
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
};

function createUser(input: CreateUserInput) {}
```

## Flags

Mal:

```ts
function save(user: User, notify: boolean) {}
```

Bien:

```ts
function save(user: User) {}
function saveAndNotify(user: User) {}
```

O separa la notificación del guardado.

## Pureza y efectos

- Una función pura depende solo de sus argumentos y no muta nada.
- Si escribe en DB, red, storage o DOM, que el nombre lo diga.
- No mezcles cálculo y persistencia.
- Command-query separation: una función devuelve dato o produce efecto, no ambos si se puede evitar.

## Extraer

- Extrae cuando el bloque tiene nombre propio.
- Extrae cuando necesitas testear una regla.
- No extraigas una línea solo para “reutilizar” una vez.
- Si la extracción genera 8 parámetros, probablemente el límite está mal.

## Composición

- Prefiere funciones pequeñas encadenadas a una función gigante.
- Evita `this` y estado compartido innecesario.
- Usa `map/filter/reduce` cuando comunique mejor que un loop.
- No encadenes tanto que pierdas legibilidad.

## Anti-patrones

- Función que hace fetch + transforma + renderiza + loguea.
- `if/else` anidados sin guard clauses.
- Booleano `isEnabled` dentro de la función que cambia todo.
- Mutar el array/objeto del parámetro sin avisar.
- `void` que a veces devuelve valor.
