# Playbook de refactor

## 1. Definir

- ¿Qué duele? (legibilidad, bugs, test, límites)
- ¿Qué comportamiento debe conservarse?
- ¿Cuál es el criterio de éxito?

## 2. Proteger

- Ejecuta tests existentes.
- Si no hay, escribe characterization tests del comportamiento actual.
- Guarda un baseline (salida, snapshot lógico, logs).

## 3. Mapear

- Identifica dependencias y llamadas.
- Marca la API pública que no puede romperse.
- Elige el primer paso más pequeño.

## 4. Refactorizar

Orden recomendado:

1. Renombrar.
2. Extraer variable.
3. Extraer función.
4. Mover a otro módulo.
5. Inline lo innecesario.
6. Dividir cálculo/efecto.
7. Reemplazar condicional por lookup/estrategia.

Después de cada paso:

- Tests.
- Typecheck.
- Lint.
- Commit pequeño.

## 5. Verificar

- Tests pasan.
- Comportamiento igual (o mejora acordada).
- API pública intacta o migrada.
- Sin código muerto.
- Sin ciclos nuevos.

## 6. Cerrar

- Elimina el código viejo.
- Actualiza docs/ADR si cambió una decisión.
- Deja nota en el PR: qué, por qué y cómo verificar.
- Si el scope creció, divide.

## Legacy

- Strangler: nueva implementación en paralelo.
- Enruta casos gradualmente.
- Compara resultados.
- Elimina lo viejo al final.

## Rollback

- Cambios pequeños y commits claros.
- Feature flag si el riesgo es alto.
- No mezcles migraciones destructivas con refactor.

## Señales de que debes parar

- No entiendes el comportamiento.
- No hay tests y el riesgo es alto.
- El PR crece sin control.
- Aparecen cambios de comportamiento.
- Necesitas tocar 20 archivos para un rename.

## Plantilla de PR

```md
## Qué
Extrae el cálculo de impuestos de `InvoiceService`.

## Por qué
Estaba duplicado en 3 lugares y no se podía testear aislado.

## Cómo verificar
- `pnpm test billing`
- `pnpm typecheck`
- Revisar que los totales no cambian.
```
