# Producto y alcance del backend

## Qué es Levertools

SaaS para crear, publicar y optimizar funnels de marketing. Combina un builder visual de landing pages con un asistente de IA que propone estructura, copy y bloques a partir de una idea. El foco es reducir el tiempo hasta la primera publicación.

Referencia de categoría: ClickFunnels. No es un clon; prioriza simplicidad y velocidad.

## Personas

| Persona | Necesidad | Implicación backend |
| --- | --- | --- |
| Emprendedor / pequeño negocio | Captar leads o vender sin equipo técnico | Auth simple, plantillas, IA, publicación rápida |
| Marketer | Iterar funnels y variantes | Duplicar, autosave, preview, métricas |
| Agencia | Varios clientes sin mezclar datos | Workspaces aislados, roles, dominios e integraciones por workspace |

## Objetivos medibles del MVP

- Primer funnel publicado en ≤ 15 minutos.
- ≥ 70 % de usuarios que empiezan un funnel lo guardan.
- ≥ 40 % de funnels nuevos usan al menos una sugerencia de IA.
- < 5 % de errores de publicación.

El backend debe permitir medir estos objetivos con eventos y auditoría, sin analítica avanzada en el MVP.

## Alcance del backend (MVP)

### Incluido

1. **Identidad y sesión**
   - Registro, login, logout, sesión actual, recuperación de contraseña.
   - Cookie de sesión `HttpOnly`, CSRF, rotación y revocación.
   - Roles `owner`, `admin`, `member` y aislamiento por workspace.

2. **Dashboard**
   - KPIs: visitantes, conversiones, funnels, ingresos (placeholder hasta billing).
   - Top funnels, actividad reciente y empty state.

3. **Funnels y builder**
   - CRUD de funnels con `draft`, `published`, `archived`.
   - Persistencia de pasos y bloques (`PageSchema` versionado).
   - Crear desde cero, plantilla o IA.
   - Autosave, duplicar, eliminar, publicar.
   - Validación estricta del schema y sanitización de contenido.

4. **Publicación**
   - Preflight de publicación.
   - Snapshot inmutable de la revisión publicada.
   - URL pública estable `https://app.levertools.com/p/:slug`.
   - Render de página pública y captura de leads.

5. **Dominios**
   - Alta, verificación DNS, estado, dominio principal.
   - Dominio activo obligatorio para publicar con marca propia.
   - TLS y enrutamiento por `Host`.

6. **Integraciones**
   - Catálogo: Facebook Meta (publicidad) y Adcombo (red CPA).
   - Conexión/desconexión con OAuth o configuración segura.
   - Tokens cifrados y nunca expuestos al frontend.
   - Webhooks firmados, idempotentes y con reintentos.

7. **Asistente IA**
   - `POST /api/ai/landing` y `POST /api/ai/block`.
   - Generación con JSON schema, validación y cuotas.
   - Prompt/versionado auditables; sin claves en el frontend.

8. **Settings**
   - Perfil, workspace, notificaciones, sesiones y seguridad.
   - Billing queda como placeholder sin cobros reales.

9. **Seguridad y operación**
   - Validación de entrada, rate limiting distribuido, auditoría, logs estructurados.
   - Backups, migraciones seguras, health checks y apagado graceful.

### Fuera de alcance inicial

- Cobros y facturación real (Stripe se integra como catálogo, no como billing propio).
- Analítica avanzada, atribución y experimentos A/B.
- Email marketing completo; solo transaccional y sincronización de leads.
- Edición móvil completa del builder (el frontend es desktop-first).
- Multi-región activa-activa y microservicios.
- Marketplaces de plantillas o comunidad.

## Supuestos

- Un usuario puede pertenecer a varios workspaces en el futuro; el MVP soporta al menos uno y el modelo se diseña con `memberships`.
- El plan (`free`, `pro`, `agency`) se almacena, pero límites de plan inicialmente solo aplican a IA y número de dominios; se documentan como configurables.
- Los textos de UI son español; algunos términos de producto (`Funnels`, `Domains`, `Integrations`) se mantienen en inglés.
- La primera región de datos es la UE; fechas en UTC y zona horaria del workspace para presentación.

## Criterios de aceptación de producto

- [ ] Un usuario puede registrarse, iniciar sesión, refrescar y cerrar sesión sin tokens en storage.
- [ ] Un usuario crea un funnel desde cero, plantilla o IA y lo recupera tras recargar.
- [ ] Los cambios del builder persisten y un error de red no los pierde.
- [ ] Publicar exige nombre, al menos un paso con contenido y dominio activo si se eligió uno.
- [ ] La URL pública permanece estable entre republicaciones.
- [ ] Un usuario de otro workspace no puede leer ni modificar recursos ajenos.
- [ ] Un dominio solo se activa tras verificación DNS real.
- [ ] La IA devuelve un schema válido y nunca HTML/CSS/JS libre.
- [ ] Las acciones sensibles quedan auditadas sin filtrar secretos.
