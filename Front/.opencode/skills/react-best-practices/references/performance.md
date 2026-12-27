# Rendimiento en React (nivel componente)

Para carga, bundles, Core Web Vitals, fuentes, imágenes, caché y runtime de página, usa `frontend-performance`. Esta guía cubre solo el render de componentes React.

## Regla base

Mide con React DevTools Profiler antes de memoizar. Sin medición, `memo` y `useMemo` solo añaden ruido.

## Cuándo memoizar

`React.memo`:

- El componente es caro de renderizar.
- Recibe las mismas props con frecuencia y el padre se re-renderiza mucho.

`useMemo`:

- El cálculo es costoso (ordenar/filtrar miles de items).
- La identidad del valor se usa como dependencia de un efecto/memo.

`useCallback`:

- La función se pasa a un componente memoizado.
- Es dependencia de un efecto que no debe re-ejecutarse.

No memoices:

- Cálculos triviales.
- Componentes que casi siempre reciben props nuevas.
- Callbacks que nadie compara.

## Keys

- Usa un id estable.
- Nunca el índice si la lista se reordena, filtra o inserta al inicio.
- `key` no se pasa como prop; si la necesitas dentro, usa otro campo.

## Renders innecesarios

- Estado demasiado alto: baja el estado al componente que lo usa.
- Contexto único con datos que cambian a distinta frecuencia: divide contextos.
- Props objeto creadas en cada render hacia componentes memoizados: estabiliza con `useMemo`.
- Componentes que se re-montan al cambiar de breakpoint o ruta.

## React Compiler

- Si el proyecto lo tiene activo, evita memoización manual redundante.
- No asumas que está activo: revisa la config.
- El compilador no corrige malas decisiones de estado ni efectos innecesarios.

## Señales de alarma

- `useEffect` que dispara otro estado y provoca cascada de renders.
- Contexto que envuelve toda la app y cambia en cada tecla.
- `useMemo` con dependencias que cambian en cada render.
- `memo` en un componente que siempre recibe props nuevas.
- Re-renderizar toda la tabla al escribir en un filtro.
- `JSON.parse(JSON.stringify(obj))` para “clonar”.
