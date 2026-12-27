# Hooks y estado

## Reglas

- Solo en componentes o custom hooks; nunca en condiciones, loops ni callbacks anidados.
- El orden de hooks debe ser estable entre renders.
- Un custom hook empieza por `use` y tiene una sola responsabilidad.

## Dónde vive el estado

1. **Local** (`useState` en el componente): por defecto.
2. **Levantado** al padre común más cercano: cuando dos hermanos lo comparten.
3. **Context**: cuando muchos descendientes lo necesitan y cambia poco.
4. **Store externo** (Zustand/Redux): solo si hay estado global real, caché o lógica transversal.

No subas estado “por si acaso”. No uses contexto global para un modal.

## Estado derivado

Mal:

```tsx
const [fullName, setFullName] = useState('');
useEffect(() => setFullName(`${first} ${last}`), [first, last]);
```

Bien:

```tsx
const fullName = `${first} ${last}`;
```

- Calcula en render lo que dependa de props/estado.
- `useMemo` solo si el cálculo es costoso o la identidad importa.

## `useEffect`

Úsalo solo para sincronizar con sistemas externos: DOM, suscripciones, timers, red no cubierta por el framework.

- Dependencias honestas; no mientas para “que corra una vez”.
- Cleanup obligatorio en suscripciones, timers y listeners.
- Si el efecto actualiza estado a partir de props, probablemente sobra.
- Para “una sola vez” en desarrollo, verifica que el cleanup soporte StrictMode.

## `useReducer`

Úsalo cuando:

- Hay varias transiciones relacionadas.
- El estado siguiente depende del anterior y de una acción.
- Quieres testear la lógica fuera del componente.

```tsx
type Action =
  | { type: 'start' }
  | { type: 'success'; data: Item[] }
  | { type: 'error'; message: string };
```

- Acciones con uniones discriminadas.
- Reducer puro y testeable.
- No lo uses para tres `setState` independientes.

## Custom hooks

- Entrada mínima y explícita.
- Retorno con nombres claros (`{ data, isLoading, error }`).
- No devuelvas el objeto entero de una librería si solo expones dos campos.
- Mantén la identidad estable de callbacks si se usan como dependencia.
- Testea el hook con `renderHook` si tiene lógica no trivial.

## Context

- Separa lectura y escritura: `useUser()` y `useUserActions()`.
- Memoiza el valor: `useMemo(() => ({ user, logout }), [user, logout])`.
- No metas en un mismo contexto datos que cambian a distinta frecuencia.
- Valida el provider con un error claro si falta.

## Datos y fetching

- Con framework (Next.js App Router, Remix) o query lib (TanStack Query), usa sus mecanismos.
- Sin ellos, encapsula en un hook:

```tsx
function useItems() {
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'error' | 'success'; data: Item[] }>({
    status: 'idle',
    data: [],
  });

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, status: 'loading' }));

    fetch('/api/items', { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => setState({ status: 'success', data }))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setState((s) => ({ ...s, status: 'error' }));
        }
      });

    return () => controller.abort();
  }, []);

  return state;
}
```

- Modela los estados definidos en `ui-ux-design`.
- Ignora respuestas obsoletas o cancélalas.

## Formularios

- Estado controlado solo cuando necesitas validación en vivo o UI dependiente.
- Si no, `FormData` + uncontrolled reduce renders.
- Errores junto al campo; `aria-invalid` y `aria-describedby`.
- No resetees el formulario desde un efecto; hazlo en el handler de éxito.
