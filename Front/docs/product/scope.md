# Alcance

## En alcance (MVP de interfaz)

- Registro, login y recuperación simulada.
- App shell con sidebar, topbar y navegación responsive.
- Dashboard con KPIs y Top Funnels.
- Lista de funnels con búsqueda, filtros y acciones.
- Crear funnel: wizard IA con integraciones (Adcombo landing/prelanding + Meta Pixel) que genera todos los pasos; métodos manuales anteriores quedan como legado en backend.
- Builder visual: pasos, bloques, inspector, preview, autosave y publicar mock.
- Asistente IA mock: prompt, propuesta, aplicar y deshacer.
- Dominios: agregar, instrucciones DNS, verificar y marcar principal (mock).
- Integraciones: catálogo, conectar/desconectar mock, estados.
- Settings: perfil, workspace, notificaciones, billing placeholder y seguridad.
- Responsive, accesibilidad y tests de los flujos críticos.

## Fuera de alcance (por ahora)

- Backend, base de datos y autenticación real.
- Pagos y facturación.
- Publicación real de landing pages.
- Verificación DNS real.
- OAuth real de terceros.
- Llamadas reales a IA.
- Multi-tenant enforcement y permisos reales.
- Analítica avanzada.

## Datos

- Todo se sirve con MSW y fixtures tipadas.
- Los contratos se documentan en `design/domain-model.md`.
- Al conectar el backend, se sustituyen handlers por API real sin cambiar pantallas.

## Fases

1. **M0**: documentación (este entregable).
2. **M1**: scaffold, tokens, UI primitives y AppShell.
3. **M2**: auth + dashboard.
4. **M3**: funnels + builder manual.
5. **M4**: IA mock + templates.
6. **M5**: domains, integrations, settings.
7. **M6**: responsive, a11y, tests, performance y CI.
