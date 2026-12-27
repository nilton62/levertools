# Flujos de trabajo

## Job story

“Cuando [situación], quiero [motivación], para [resultado].”

Ejemplo: “Cuando cierro el mes, quiero generar y enviar facturas, para cobrar sin revisar planillas.”

## Anatomía de un flujo

1. Punto de entrada: dónde empieza el usuario.
2. Camino feliz.
3. Decisiones y ramas.
4. Errores y recuperación.
5. Estado final y confirmación.
6. Salida: qué ve después.

Plantilla en `../assets/flow-template.md`.

## Reducir pasos

- Elimina campos que se pueden inferir o pedir después.
- Agrupa pasos cortos; divide los largos.
- Precarga datos conocidos.
- Permite guardar borrador si el flujo es largo.
- No pidas confirmación de lo reversible: ofrece undo.

## Formularios multi-paso

- Muestra progreso y cuánto falta.
- Un objetivo por paso.
- Valida al avanzar y al final; no en cada tecla.
- Permite volver sin perder datos.
- Resume antes de enviar si hay consecuencias.

## Onboarding

- Lleva a la primera acción valiosa, no a un tour de UI.
- Pide solo lo necesario para empezar.
- Ofrece plantillas o ejemplos para evitar pantalla vacía.
- Permite saltar y retomar después.
- Mide activación (primera tarea completada), no clics.

## Acciones destructivas

- Irreversible: confirmación explícita con el nombre del objeto.
- Reversible: undo inmediato, sin modal.
- Evita doble confirmación en acciones de bajo riesgo.
- Nunca uses “¿Estás seguro?” sin explicar la consecuencia.

## Errores

- Di qué pasó, por qué y cómo resolverlo.
- Conserva lo que el usuario escribió.
- Ofrece reintento cuando aplique.
- Enlaza a soporte solo si no hay auto-solución.

## Auth

Login, registro, reset y MFA siguen las restricciones de `web-app-security`. Esta guía define el recorrido y el copy; la seguridad define qué validar, qué revelar y cómo manejar la sesión.

## Métricas

- Task success rate.
- Pasos y tiempo hasta completar.
- Puntos de abandono del embudo.
- Errores por tarea.

## Anti-patrones

- Flujos que obligan a crear una entidad antes de poder explorar.
- Wizard para una tarea de un solo campo.
- Validar todo al final y perder datos.
- Confirmaciones encadenadas.
- Callejones sin salida sin acción siguiente.
