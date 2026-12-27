# UX writing

## Principios

- Claro antes que ingenioso.
- Concreto: di qué pasa y qué hacer.
- Breve: una idea por frase.
- Consistente: mismo término para el mismo concepto.
- Respetuoso: sin culpar ni asustar.

## Botones y acciones

- Usa verbos específicos: “Guardar cambios”, “Enviar factura”, “Invitar equipo”.
- Evita “Aceptar”, “OK”, “Continuar” cuando se puede nombrar la acción.
- El label debe completar: “Quiero ___”.
- Acción destructiva con verbo y objeto: “Eliminar proyecto”.

## Errores

Estructura: qué pasó + por qué + cómo resolverlo.

- Mal: “Error de validación”.
- Bien: “El RUT no es válido. Revisa el dígito verificador.”
- Mal: “Algo salió mal”.
- Bien: “No pudimos guardar los cambios. Revisa tu conexión e intenta de nuevo.”
- No uses códigos internos ni jerga.

## Empty states

- Título: qué falta.
- Cuerpo: por qué importa o qué hacer.
- CTA: acción principal.

Ejemplo:

> **Aún no tienes proyectos**
> Crea tu primer proyecto para organizar tareas y compartirlo con tu equipo.
> [Crear proyecto]

## Confirmaciones

- Explica la consecuencia, no solo “¿Estás seguro?”.
- Nombra el objeto: “Se eliminará la factura #1043 y no se podrá recuperar.”
- Si es reversible, prefiere undo en lugar de modal.

## Onboarding y ayudas

- Explica el beneficio, no el botón.
- Una idea por paso.
- Permite saltar.
- Enlaza a ayuda contextual solo cuando aporte.

## Tono

- Directo y neutro.
- Sin signos de exclamación en errores.
- Sin humor en acciones destructivas o fallos.
- Sin “por favor” repetido en cada línea.

## i18n

- Evita concatenar frases; usa placeholders con contexto.
- No asumas orden de palabras.
- Deja espacio para textos más largos.
- Formatea fechas, monedas y números según locale.
