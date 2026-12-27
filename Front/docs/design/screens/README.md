# Pantallas

Índice y plantilla de especificaciones de pantalla.

## Índice

| Pantalla | Ruta | Documento |
| --- | --- | --- |
| Register | `/register` | [auth-register.md](auth-register.md) |
| Verify email | `/verify-email` | [auth-verify-email.md](auth-verify-email.md) |
| Login | `/login` | [auth-login.md](auth-login.md) |
| Forgot password | `/forgot-password` | [auth-forgot-password.md](auth-forgot-password.md) |
| Reset password | `/reset-password` | [auth-reset-password.md](auth-reset-password.md) |
| Dashboard | `/dashboard` | [dashboard.md](dashboard.md) |
| Funnels | `/funnels` | [funnels-list.md](funnels-list.md) |
| Funnel Builder | `/funnels/:id/builder` | [funnel-builder.md](funnel-builder.md) |
| Domains | `/domains` | [domains.md](domains.md) |
| Integrations | `/integrations` | [integrations.md](integrations.md) |
| Settings | `/settings` | [settings.md](settings.md) |

## Plantilla

Cada pantalla debe incluir:

1. **Objetivo**: qué resuelve y para quién.
2. **Ruta y navegación**: cómo se llega y cómo se sale.
3. **Layout**: desktop, tablet y móvil.
4. **Secciones y componentes**: orden visual.
5. **Acciones**: principal y secundarias.
6. **Estados**: default, loading, empty, error, success, sin permiso.
7. **Datos mock**: entidades y fixtures.
8. **Copy**: títulos, labels, errores.
9. **Accesibilidad**: teclado, foco, labels.
10. **Criterios de aceptación**: verificables.

## Reglas

- Una pantalla tiene una acción principal.
- Toda pantalla define sus estados antes de implementarse.
- Los textos y errores se escriben en español; los términos de producto (Funnels, Domains, Integrations) se mantienen en inglés.
- No dupliques reglas de diseño: enlaza a `design-system/` y a las skills.
