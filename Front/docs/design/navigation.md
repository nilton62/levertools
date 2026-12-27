# Navegación

## Sidebar

| Ítem | Ruta | Icono sugerido |
| --- | --- | --- |
| Dashboard | `/dashboard` | LayoutDashboard |
| Funnels | `/funnels` | Filter / Workflow |
| Domains | `/domains` | Globe |
| Integrations | `/integrations` | Plug |
| Settings | `/settings` | Settings |
| Salir | `/login` | LogOut |

- Marca el ítem activo con fondo, color y peso, no solo color.
- Mantén el orden del boceto original.
- En móvil, sidebar como drawer con overlay y cierre por Escape.
- En tablet, sidebar colapsada a iconos.

## Topbar

- Título de página y breadcrumb contextual.
- Acción principal de la página a la derecha.
- Menú de usuario: perfil, settings, salir.
- En el dashboard, CTA “Crear funnel”.
- En funnels, CTA “+ Crear funnel”.

## Builder

- Fullscreen, sin sidebar.
- Topbar propia:
  - Volver a Funnels.
  - Nombre del funnel editable.
  - Estado de guardado (`Guardado`, `Guardando`, `Error`).
  - Preview.
  - Publicar.
  - Abrir asistente IA.
- Navegación de pasos en columna izquierda.
- Inspector a la derecha.
- Salir con cambios sin guardar pide confirmación.

## Settings

- Tabs horizontales: Perfil, Workspace, Notificaciones, Billing, Seguridad.
- La tab activa se refleja en la URL.
- En móvil, tabs scrollables; no conviertas en acordeón sin necesidad.

## Móvil

- Navegación principal en drawer o bottom nav (3–5 destinos).
- El builder en móvil es principalmente preview; la edición completa es desktop.
- Targets ≥ 44 px y safe areas.

## Wayfinding

- Título de página = label de navegación.
- Breadcrumbs solo en Funnels → Builder → Preview.
- Conserva filtros y scroll al volver de un detalle.
- Deep links a funnels, tabs de settings y preview.

## Referencias

- Adaptación responsive: `responsive-design`.
- Transiciones y estados activos: `microinteractions`.
- IA y flujos: `ui-ux-design`.
