# Contenido y copy

## Tono

- Directo, claro y profesional.
- Sin culpar al usuario.
- Sin humor en errores o acciones destructivas.
- Una idea por frase.

## Idioma

- UI en español.
- Términos de producto en inglés: Funnels, Domains, Integrations, Builder.
- Mantén el mismo término para el mismo concepto.

## Botones

- Verbos específicos: “Guardar cambios”, “Crear funnel”, “Publicar”.
- Evita “Aceptar”, “OK”, “Continuar” cuando se puede nombrar la acción.
- Acción destructiva con verbo y objeto: “Eliminar funnel”.

## Errores

Estructura: qué pasó + cómo resolverlo.

| Situación | Copy |
| --- | --- |
| Login inválido | “Credenciales inválidas”. |
| Email inválido | “Revisa el formato del correo”. |
| Contraseña corta | “Usa al menos 12 caracteres”. |
| Guardado fallido | “No pudimos guardar los cambios. Revisa tu conexión e intenta de nuevo”. |
| Publicación fallida | “No pudimos publicar el funnel. Tu borrador sigue guardado”. |
| DNS no encontrado | “No encontramos el registro. Revisa el CNAME y vuelve a intentar”. |
| IA fallida | “No pudimos generar la propuesta. Intenta de nuevo”. |

## Empty states

- Título: qué falta.
- Cuerpo: por qué importa o qué hacer.
- CTA: acción principal.

Ejemplos:

> **Aún no tienes funnels**
> Crea tu primer funnel para empezar a captar leads.
> [Crear funnel]

> **Aún no tienes dominios**
> Conecta un dominio para publicar con tu marca.
> [Conectar dominio]

## Confirmaciones

- Explica la consecuencia, no solo “¿Estás seguro?”.
- Nombra el objeto.
- Si es reversible, prefiere undo.

Ejemplo:

> **Eliminar funnel**
> Se eliminará “Matcha launch” y no se podrá recuperar.
> [Eliminar] [Cancelar]

## Estados

- `draft` → “Borrador”.
- `published` → “Publicado”.
- `archived` → “Archivado”.
- Dominio `pending` → “Pendiente”.
- Dominio `verifying` → “Verificando”.
- Dominio `active` → “Activo”.
- Integración `connected` → “Conectado”.

## Fechas y números

- Fechas relativas para actividad reciente; absolutas en tablas.
- Números con separador de miles.
- Moneda con símbolo y decimales solo si aplica.

## i18n

- No concatenar frases.
- Placeholders con contexto.
- Dejar espacio para textos más largos.
- Formatear fechas/monedas por locale.
