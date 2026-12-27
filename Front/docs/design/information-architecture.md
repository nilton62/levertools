# Arquitectura de información

## Sitemap

```text
Levertools
├── Auth
│   ├── Register        /register
│   ├── Verify email    /verify-email
│   ├── Login           /login
│   ├── Recuperar       /forgot-password
│   └── Nueva contraseña /reset-password
├── App
│   ├── Dashboard       /dashboard
│   ├── Funnels         /funnels
│   │   ├── Nuevo       /funnels/new
│   │   ├── Builder     /funnels/:id/builder
│   │   └── Preview     /funnels/:id/preview
│   ├── Domains         /domains
│   ├── Integrations    /integrations
│   └── Settings        /settings
│       ├── Perfil      /settings/profile
│       ├── Workspace   /settings/workspace
│       ├── Notificaciones /settings/notifications
│       ├── Billing     /settings/billing
│       └── Seguridad   /settings/security
└── Público
    └── Landing publicada  /p/:slug o dominio propio
```

## Jerarquía

1. **Auth**: acceso, sin shell.
2. **App shell**: sidebar + topbar + contenido.
3. **Funnels**: lista → detalle/builder.
4. **Builder**: experiencia fullscreen, fuera del shell para maximizar espacio.
5. **Settings**: tabs, no páginas profundas.

## Responsabilidades por sección

| Sección | Responsabilidad |
| --- | --- |
| Dashboard | Estado general: KPIs, top funnels, actividad. |
| Funnels | Crear, buscar, filtrar y administrar funnels. |
| Builder | Editar pasos, bloques y contenido; IA; preview; publicar. |
| Domains | Conectar y verificar dominios. |
| Integrations | Conectar servicios externos. |
| Settings | Preferencias de cuenta, workspace y seguridad. |

## Reglas

- Toda pantalla del app shell tiene título y acción principal claros.
- El builder no muestra la sidebar para priorizar el canvas.
- Los flujos destructivos (eliminar funnel, desconectar dominio) requieren confirmación.
- Las rutas profundas deben poder abrirse directamente (deep link).
- `Settings` no debe mezclar configuración de cuenta con facturación en la misma vista.

## Rutas y protección

- Rutas de auth: públicas.
- Rutas de app: envueltas por `ProtectedRoute`, que espera `/auth/me`.
- La autorización real la aplica el backend; el frontend solo evita parpadeos y redirige a login.
- `returnTo` solo acepta rutas internas.
