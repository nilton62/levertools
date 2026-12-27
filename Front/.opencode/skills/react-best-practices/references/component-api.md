# API de componentes reutilizables

## Cuándo extraer

Extrae cuando:

- La misma estructura se repite 3+ veces con variaciones reales.
- Hay una regla de negocio o accesibilidad que debe aplicarse siempre.
- Necesitas una API estable para que otros equipos la consuman.

No extraigas cuando:

- Solo cambia el contenido: usa `children`.
- La única variación es una clase suelta: acepta `className`.
- Aún no conoces los casos de uso: espera al tercer uso real.

Reglas generales de abstracción y nombres: ver `clean-code`.

## Anatomía de una API sana

```tsx
type AlertTone = 'info' | 'success' | 'warning' | 'danger';

interface AlertProps extends ComponentPropsWithRef<'div'> {
  tone?: AlertTone;
  title: string;
  onDismiss?: () => void;
}
```

- Extiende props nativas para heredar `className`, `id`, `aria-*`, `style`.
- Usa uniones literales en lugar de `string` o booleanos combinados.
- `variant`/`size`/`tone` reemplazan `isPrimary`, `isLarge`, `isError`.
- Los callbacks se nombran por evento: `onDismiss`, `onValueChange`.

## Variantes

```tsx
const toneClasses: Record<AlertTone, string> = {
  info: 'alert-info',
  success: 'alert-success',
  warning: 'alert-warning',
  danger: 'alert-danger',
};
```

- Un mapa tipado evita `if/else` largos y clases faltantes.
- Si una variante necesita markup distinto, quizá son dos componentes.

## Controlled y uncontrolled

```tsx
interface TabsProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}
```

- `value` = controlado; `defaultValue` = no controlado.
- Deriva el valor actual: `const current = value ?? internalValue`.
- Llama a `onValueChange` en ambos modos.
- No mezcles ambos sin documentarlo.

## Compound components

```tsx
<Tabs defaultValue="general">
  <Tabs.List>
    <Tabs.Trigger value="general">General</Tabs.Trigger>
    <Tabs.Trigger value="billing">Facturación</Tabs.Trigger>
  </Tabs.List>
  <Tabs.Panel value="general">...</Tabs.Panel>
</Tabs>
```

- Usa context interno para compartir `value` y `onValueChange`.
- Valida que `Trigger`/`Panel` se usen dentro del provider.
- Mantén los subcomponentes como propiedades del principal (`Tabs.List`).

## Headless

Separa lógica y presentación:

```tsx
function useDisclosure(initial = false) {
  const [isOpen, setIsOpen] = useState(initial);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((v) => !v), []);
  return { isOpen, open, close, toggle };
}
```

- El hook no renderiza nada.
- El componente aporta el markup y los estilos.
- Facilita tests de lógica sin DOM.

## `ref` y props nativas

- React 19: `ref` es una prop normal; inclúyela en `ComponentPropsWithRef`.
- React 18: usa `forwardRef` y pasa el ref al nodo raíz.
- No redefinas `onClick`, `disabled`, `children`, `className`; hereda y extiende.

## Documentación

- Un ejemplo de uso mínimo por componente.
- Storybook si el repo ya lo usa; no lo introduzcas sin acuerdo.
- Documenta estados: loading, disabled, error, empty.
- No escribas JSDoc que repita el nombre de la prop.

## Errores comunes

- Componente “navaja suiza” con 12 props booleanas.
- Wrapper de una línea que solo reenvía props.
- API que filtra props y rompe `aria-*`.
- `key` con índice en listas que se reordenan.
- `children` tipado como `any` o `ReactNode` sin restricción cuando el componente necesita estructura.
- Componente que hace fetch, gestiona formulario y pinta tabla a la vez.
