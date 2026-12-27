# Code review senior — React

Revisión general de legibilidad, tipos y errores: `clean-code`. Estrategia y tooling de tests: `frontend-testing`. Aquí solo lo React-específico.

## Componente

- [ ] ¿La API es mínima y predecible?
- [ ] ¿Se extienden props nativas en vez de redefinirlas?
- [ ] ¿Las variantes usan uniones tipadas?
- [ ] ¿Implementa los estados definidos en `ui-ux-design` (loading/empty/error/disabled)?
- [ ] ¿Es accesible por teclado y tiene labels?
- [ ] ¿El componente tiene una sola responsabilidad?
- [ ] ¿Se podría resolver con composición en vez de más props?

## Estado y hooks

- [ ] ¿Hay estado derivable guardado en `useState`?
- [ ] ¿Cada `useEffect` sincroniza algo externo?
- [ ] ¿Las dependencias son honestas?
- [ ] ¿Hay cleanup en suscripciones/timers/listeners?
- [ ] ¿El estado vive lo más cerca posible de quien lo usa?
- [ ] ¿El contexto está dividido y memoizado?
- [ ] ¿Los custom hooks tienen una responsabilidad?

## Tipos

- [ ] Sin `any` ni `as` innecesario.
- [ ] Props públicas explícitas.
- [ ] Uniones discriminadas para variantes/acciones.
- [ ] Sin tipos duplicados que puedan divergir.
- [ ] `children` tipado correctamente.

## Datos

- [ ] No hay fetch manual en `useEffect` si existe framework/query lib.
- [ ] Respuestas obsoletas se cancelan o ignoran.
- [ ] Errores de red se muestran al usuario.
- [ ] Manejo general de errores: ver `clean-code`.

## Rendimiento

- [ ] No hay memoización sin medición.
- [ ] Keys estables en listas.
- [ ] No hay renders en cascada por efectos.
- [ ] Listas grandes virtualizadas/paginadas si aplica.
- [ ] Carga, bundles y CWV: ver `frontend-performance`.

## Tests

- [ ] Tests por comportamiento, no implementación.
- [ ] Se cubren los estados definidos en `ui-ux-design`.
- [ ] Estrategia, MSW y tooling: ver `frontend-testing`.

## Preguntas para el autor

1. ¿Qué pasa si el usuario hace doble click o envía dos veces?
2. ¿Qué se muestra mientras carga y si falla?
3. ¿Funciona con teclado y lector de pantalla?
4. ¿Qué ocurre con datos vacíos o muy grandes?
5. ¿Este estado puede derivarse de otro?
6. ¿Este efecto es realmente necesario?
7. ¿El componente se reutiliza en 3 lugares reales o es abstracción preventiva?
