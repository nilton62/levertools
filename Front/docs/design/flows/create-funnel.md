# Flujo: crear funnel

Pantalla: [Funnels](../screens/funnels-list.md), [Builder](../screens/funnel-builder.md).

```mermaid
flowchart TD
  A[/funnels] --> B[+ Crear funnel]
  B --> C[Paso 1 · Integraciones y estructura]
  C --> D{¿Adcombo?}
  D -- No --> E[Landing + gracias · 2 pasos]
  D -- Sí --> F{¿Prelanding?}
  F -- No --> G[Landing de ventas con formulario Adcombo + gracias · 2 pasos]
  F -- Sí --> H[Prelanding + landing de ventas con formulario Adcombo + gracias · 3 pasos]
  E --> I[Meta Pixel opcional]
  G --> I
  H --> I
  I --> J[Paso 2 · Prompt + objetivo + tono]
  J --> K[POST /api/ai/funnel]
  K --> L[Funnel draft con pasos freeform + configuración aplicada]
  L --> M[Builder]
```

## Pasos

1. Clic en “+ Crear funnel”.
2. Paso 1 — Integraciones y estructura:
   - Red CPA: Adcombo (requiere API key configurada y oferta) o sin red CPA.
   - Si Adcombo: elegir oferta y estructura **Solo landing page** (2 pasos) o **Con prelanding** (3 pasos).
   - Publicidad: elegir un Meta Pixel configurado o “Sin Meta Pixel”.
3. Paso 2 — Prompt y generación:
   - Nombre opcional, prompt (≥20 caracteres), objetivo y tono.
   - Selector de skills igual al del builder: Automático, bundles (Craft premium, Alta conversión, Editorial premium, Lead magnet) o hasta 4 skills individuales; se muestran las skills siempre activas.
   - Landings de referencia opcionales: hasta 5 URLs `https://` con rol (`General`, `Prelanding`, `Landing de ventas`, `Página de gracias`); botón **Analizar** con preview de título/producto/precio/imágenes/warnings; se envían como `references` al generar.
   - Se muestra el resumen de pasos a generar (`Prelanding → Landing de ventas → Página de gracias` o `Landing de ventas → Página de gracias`).
4. `POST /api/ai/funnel` genera todos los pasos freeform con IA, aplica el formulario Adcombo y el CTA `?step=2`, guarda el Meta Pixel y crea el funnel en estado `draft`.
5. Abrir el builder con el primer paso; el funnel aparece en la lista y se puede editar/publicar.

## Validaciones

- Si se elige Adcombo: API key configurada, al menos una oferta y oferta seleccionada.
- `metaPixelId` opcional pero debe existir en `meta_pixels` del workspace.
- Prompt IA mínimo 20 caracteres.
- La landing de ventas con Adcombo debe contener un formulario editable; si la IA no lo genera, la petición devuelve error 422.

## Estados

- **loading**: generando todos los pasos (puede tardar unos minutos en DeepSeek); el modal no se cierra.
- **error**: mensaje del backend con reintento; no se pierde el prompt.
- **success**: funnel creado y builder abierto.

## Reglas

- No crear duplicados por doble clic.
- No limitar el diseño de cada landing: HTML/CSS/JS libre con contrato freeform (`data-lt-*`) y skills.
- El funnel creado debe aparecer en la lista al volver.

## Criterios de aceptación

- [ ] Sin Adcombo se generan 2 pasos (landing + gracias).
- [ ] Adcombo landing genera 2 pasos (landing de ventas con formulario Adcombo + gracias).
- [ ] Adcombo prelanding genera 3 pasos (prelanding con CTA `?step=2` + landing de ventas + gracias).
- [ ] Meta Pixel seleccionado se inyecta en páginas públicas.
- [ ] El funnel persiste y se abre en el builder.
