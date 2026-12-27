# Flujos

Diagramas y reglas de los recorridos principales.

## Índice

| Flujo | Documento |
| --- | --- |
| Auth (registro, login, recuperación) | [auth.md](auth.md) |
| Crear funnel | [create-funnel.md](create-funnel.md) |
| Builder | [builder.md](builder.md) |
| Asistente IA | [ai-assistant.md](ai-assistant.md) |
| Publicar funnel | [publish-funnel.md](publish-funnel.md) |
| Conectar dominio | [connect-domain.md](connect-domain.md) |
| Conectar integración | [integration.md](integration.md) |

## Convención

- Un flujo por archivo.
- Diagrama Mermaid + pasos + estados + errores.
- Enlaza a la pantalla correspondiente en `screens/`.
- Usa la plantilla de `ui-ux-design/assets/flow-template.md` como base.

## Reglas

- Todo flujo define camino feliz, ramas y recuperación.
- Toda acción destructiva tiene confirmación o undo.
- Los flujos mock deben poder recorrerse de principio a fin sin backend.
