# Flujo: asistente IA

Pantalla: [Funnel Builder](../screens/funnel-builder.md).

## Objetivo

Convertir una idea escrita en una propuesta de funnel (pasos + bloques + copy) que el usuario puede aplicar, regenerar o descartar.

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> generating: Enviar prompt
  generating --> proposal: Propuesta generada
  generating --> error: Fallo o timeout
  proposal --> applied: Aplicar
  proposal --> generating: Regenerar
  proposal --> idle: Descartar
  error --> generating: Reintentar
  applied --> idle: Cerrar
```

## Entrada

- Prompt libre (“Quiero captar leads para mi curso de matcha”).
- Objetivo: leads, ventas, registro.
- Audiencia.
- Tono: profesional, cercano, directo.
- Template opcional.

## Salida

- Nombre del funnel.
- Pasos propuestos con tipo y orden.
- Bloques por paso.
- Copy inicial.

## Acciones

- **Aplicar todo**: reemplaza el funnel actual con confirmación.
- **Aplicar sección**: solo un paso o bloque.
- **Regenerar**: nueva propuesta con el mismo prompt.
- **Insertar bloque**: agrega un bloque sugerido.
- **Explicar**: por qué propone esa estructura.

## Reglas

- No sobrescribir sin confirmación.
- Mantener undo después de aplicar.
- No llamar a APIs externas desde el frontend.
- No incluir secretos ni API keys.
- Si falla, conservar el prompt y permitir reintentar.

## Mock

- `generateFunnelProposal(prompt, options)` determinista por template.
- Latencia simulada 1–2 s.
- Toggle de error para probar estados.
- Propuesta de ejemplo: landing → opt-in → thank-you.

## Contrato futuro

`POST /api/ai/funnel-proposal` con `{ prompt, goal, audience, tone }` y respuesta `AiGeneration`. El backend maneja el proveedor de IA y las credenciales.

## Criterios de aceptación

- [ ] Prompt genera propuesta mock.
- [ ] Aplicar pide confirmación si reemplaza contenido.
- [ ] Regenerar cambia la propuesta.
- [ ] Error permite reintentar sin perder el prompt.
- [ ] Undo revierte lo aplicado.
