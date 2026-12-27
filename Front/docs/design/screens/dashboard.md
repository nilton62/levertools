# Dashboard

- **Ruta**: `/dashboard`
- **Objetivo**: mostrar el estado del workspace y la siguiente acción.
- **Prioridad**: alta.

## Layout

- App shell: sidebar + topbar + contenido.
- Desktop: grid de 12 columnas.
- Tablet: KPIs en 2 columnas.
- Móvil: KPIs en 1 columna, gráficos a ancho completo.

## Secciones

1. **PageHeader**: “Dashboard” + CTA “Crear funnel”.
2. **KPIs**: Conversions, Top Funnels, Visitors, Revenue (mock).
3. **Conversions**: card con gráfico o placeholder.
4. **Top Funnels**: lista de 3–5 funnels con conversiones.
5. **Actividad reciente**: cambios, publicaciones o errores.
6. **Empty state** si no hay funnels.

## Acciones

- Principal: crear funnel → `/funnels/new`.
- Secundarias: ver funnel, abrir builder, ver analítica.

## Estados

- **loading**: skeletons de KPIs y lista.
- **empty**: “Aún no tienes funnels” + CTA.
- **error**: reintentar + soporte.
- **success**: datos del workspace.
- **sin permiso**: vista limitada si el rol no permite editar.

## Datos mock

- Workspace `Levertools`.
- KPIs: 1.240 visitors, 186 conversions, 4 funnels.
- Top funnels del boceto:
  - Funnels 1 - matcha - 20 conversiones.
  - Funnels 10 - matcha - 10 conversiones.
  - Funnels 2 - filo - 8 conversiones.

## Copy

- Título: “Dashboard”.
- Empty: “Tu primer funnel empieza aquí”.
- Error: “No pudimos cargar el dashboard”.

## Accesibilidad

- KPIs con texto, no solo color.
- Gráficos con resumen textual o tabla alternativa.
- CTA alcanzable por teclado.
- Skeletons anunciados como carga.

## Criterios de aceptación

- [ ] KPIs y Top Funnels se ven como el boceto.
- [ ] Empty state aparece sin funnels.
- [ ] Error permite reintentar.
- [ ] Responsive 1/2/4 columnas.
- [ ] CTA lleva a crear funnel.
