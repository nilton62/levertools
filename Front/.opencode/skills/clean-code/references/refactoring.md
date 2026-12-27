# Refactoring

## Antes de tocar

1. Entiende el comportamiento actual.
2. Busca tests; si no hay, escribe characterization tests.
3. Define el objetivo: legibilidad, testabilidad, rendimiento o límites.
4. Haz cambios pequeños y verificables.

## Characterization tests

- Capturan el comportamiento actual, aunque no sea “correcto”.
- Sirven de red de seguridad.
- No cambies comportamiento en el mismo commit.

## Pasos seguros

1. Renombrar.
2. Extraer función/variable.
3. Mover a otro módulo.
4. Inline lo innecesario.
5. Dividir fases (cálculo / efecto).
6. Reemplazar condicional por lookup/estrategia.
7. Verificar después de cada paso.

## Extract function

- Extrae un bloque con nombre propio.
- Pasa solo lo necesario.
- Devuelve un resultado claro.
- Si necesitas 8 parámetros, el diseño está mal.

## Move

- Mueve el comportamiento cerca de los datos.
- Actualiza la API pública.
- Verifica imports y tests.

## Rename

- Hazlo en un commit separado si es grande.
- Usa el refactor del IDE, no find/replace.
- Actualiza tests, docs y mensajes.

## Strangler

Para legacy:

1. Crea la nueva implementación en paralelo.
2. Enruta una parte del tráfico o de los casos.
3. Compara resultados.
4. Migra por completo.
5. Elimina el código viejo.

## Seams

- Introduce un punto de sustitución para testear (interfaz, adapter, inyección).
- No metas mocks en producción.
- Prefiere dependencias explícitas.

## Reglas

- Un refactor no cambia comportamiento.
- Un commit/PR por refactor.
- Si el scope crece, divide.
- No refactorices y añadas features en el mismo cambio.
- Verifica tests, typecheck y lint.
- Ten plan de rollback.

## Cuándo no refactorizar

- No hay tests y el riesgo es alto.
- El código va a desaparecer.
- El coste supera el beneficio.
- Solo es preferencia estética.

## Playbook

Pasos detallados en `../assets/refactor-playbook.md`.
