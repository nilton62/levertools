# Modelo de amenazas

## Activos

- Credenciales, hashes de contraseña, sesiones y tokens CSRF.
- Datos de workspaces: funnels, pasos, bloques, dominios, leads.
- Tokens OAuth y secretos de webhooks/integraciones.
- Claves de IA, configuración y secretos de infraestructura.
- Páginas publicadas y su disponibilidad/integridad.
- Registros de auditoría y backups.

## Actores

| Actor | Confianza |
| --- | --- |
| Visitante anónimo | No confiable |
| Usuario autenticado (`member`) | Confianza limitada al workspace |
| Admin de workspace | Alta, sin acceso a billing/owner |
| Owner | Máxima dentro del workspace |
| Operador de plataforma | Break-glass auditado |
| Proveedor externo (OAuth, IA, email) | Semi-confiable; validar respuestas |
| Atacante externo | No confiable |
| Dependencia comprometida | Riesgo de supply chain |

## Fronteras de confianza

1. Navegador ↔ API (HTTPS, cookies, CORS, CSRF).
2. API ↔ PostgreSQL (credenciales, RLS, SQL).
3. API ↔ Redis (rate limits, colas; no datos sensibles).
4. API/worker ↔ S3 (credenciales, URLs firmadas).
5. API ↔ proveedor IA (PII, prompt injection).
6. API ↔ proveedores OAuth/webhooks (tokens, firmas).
7. Proxy/CDN ↔ app (`X-Forwarded-*`, `Host`).
8. Dominio custom ↔ plataforma (verificación DNS/TLS).
9. CI/CD ↔ producción (secretos, artefactos).

## STRIDE

| Amenaza | Escenario | Control |
| --- | --- | --- |
| Spoofing | Robo de sesión/cookie | HttpOnly/Secure/SameSite, rotación, revocación, CSRF |
| Spoofing | Webhook falso | HMAC, timestamp, secreto por endpoint |
| Tampering | Modificar funnel ajeno | Tenant/ownership en query, RLS, tests |
| Tampering | Alterar payload de webhook | Firma sobre raw body, timing-safe |
| Repudiation | Negar acción sensible | Auditoría append-only con actor/requestId |
| Information disclosure | IDOR/BOLA | Query con workspace, 404, tests dos tenants |
| Information disclosure | Cache cross-tenant | Cache key con workspace/version |
| Information disclosure | Logs con tokens/PII | Redacción, revisión, retención |
| Denial of service | Login/IA/export abuse | Rate limit distribuido, cuotas, colas, límites |
| Elevation of privilege | `role`/`workspaceId` del cliente | Contexto server-side, policy central, tests |
| Elevation of privilege | Job con tenant falso | Revalidar en worker |
| XSS | HTML enriquecido/IA | Sanitización servidor, CSP, allowlist |
| SSRF | Webhook URL / imagen remota | Allowlist, DNS/IP checks, no redirects |
| SQL injection | Sort/filtros/IDs | Parametrización, allowlist de identificadores |
| Supply chain | Paquete comprometido | Lockfile, auditoría, scripts, SBOM |
| Prompt injection | Prompt intenta cambiar reglas | System prompt, schema estricto, no tools, validación |
| Domain hijack | CNAME a otro proveedor | TXT de verificación, revalidación, TLS |
| Replay | Webhook repetido | Dedupe por eventId, timestamp, idempotencia |

## Escenarios clave

### 1. Usuario de workspace B accede a funnel de A

- `GET /funnels/:id` filtra `workspace_id`; si no existe, 404.
- RLS configurada con `app.workspace_id`.
- Test con dos sesiones y IDs reales.
- No usar `findUnique(id)` sin tenant.

### 2. Miembro intenta convertirse en owner

- `PATCH` de membership exige owner.
- `role`/`workspaceId` del body se ignoran.
- Policy central; test de escalada vertical.
- Auditoría de cambio de rol.

### 3. Robo de cookie de sesión

- Cookie `HttpOnly`/`Secure`/`SameSite`; no accesible por JS.
- Rotación en login/MFA; revocación por sesión.
- CSRF en mutaciones; `Origin` validado.
- Detección de reuse de token de refresh (si se añade).

### 4. CSRF en publicación/eliminación

- Token CSRF obligatorio + `SameSite=Lax` + origin check.
- No aceptar `GET` para mutaciones.
- Webhooks exentos solo con firma.

### 5. XSS en landing publicada

- Texto enriquecido sanitizado en escritura y render.
- Sin `<script>`, `<iframe>`, `on*`, CSS libre.
- CSP estricta; no `unsafe-inline`.
- URLs allowlist; `rel=noopener`.

### 6. SSRF desde webhook custom y URLs de referencia

- Solo HTTPS; resolver DNS y bloquear loopback/privadas/link-local/metadata. Aplicado también al analizador de landings de referencia (`modules/ai/reference.ts`): puerto 443, IPs validadas con DNS pinning, redirecciones revalidadas (máx 3), timeout y tamaño máximo; contenido HTML tratado como no confiable sin ejecutar scripts.
- No seguir redirects sin revalidar; timeouts y tamaño de respuesta.
- Egress firewall/proxy.
- Validar también imágenes remotas si se permiten.

### 7. Replay de webhook de pago

- Verificar firma y timestamp ±5 min.
- Dedupe `(provider,eventId)` con PK.
- Worker idempotente; efecto de negocio una vez.
- No confiar en el payload para el tenant; mapear por conexión.

### 8. Prompt injection en IA

- El prompt del usuario es dato, no instrucción de sistema.
- No permitir tools, URLs internas, acceso a otros tenants.
- Salida JSON validada y allowlist de bloques.
- Moderación y límites de coste.
- No registrar prompts completos con PII.

### 9. Dominio secuestrado o mal configurado

- Verificación TXT + CNAME/A; revalidar.
- No activar solo por CNAME existente.
- TLS gestionado; HSTS; no cookies de app en dominio custom.
- Monitorizar cambios DNS y expiración de certificados.

### 10. Fuga por logs/observabilidad

- Redacción en logger, no solo en call sites.
- No loguear bodies, cookies, headers de auth, prompts completos.
- Acceso restringido a logs/auditoría; retención.
- Tests de redacción con payloads representativos.

## Riesgos residuales

- Kysely 0.x puede introducir breaking changes; mitigar con lockfile y tests.
- Postgres 19 es reciente; validar hosting gestionado.
- Dominios custom dependen del proveedor DNS del cliente; propagación y errores externos.
- IA puede alucinar contenido; validación estructural no garantiza veracidad.
- OAuth de terceros puede cambiar scopes/API; adaptadores y tests de contrato.
- Ataques DDoS volumétricos requieren protección de red/CDN, no solo app.
- Insider con acceso a DB puede leer datos; cifrado/auditoría/roles mitigan, no eliminan.

## Supuestos

- TLS termina en proxy/CDN confiable.
- Secretos se inyectan en runtime, no en imagen.
- Base y Redis no están expuestos a internet.
- Backups cifrados y con acceso restringido.
- El equipo revisa migraciones y cambios de infraestructura.

## Criterios de aceptación

- [ ] Cada amenaza alta tiene control implementado y test.
- [ ] Pruebas de dos tenants y de escalada pasan.
- [ ] CSRF/rate limit/webhook replay verificados.
- [ ] Redacción de logs verificada.
- [ ] Riesgos residuales documentados y aceptados por el responsable.

## Actualización 2026-12-23 — controles de publicación estática

- **Aislamiento S3/tenant**: cada funnel/dominio tiene `site_id` opaco; el prefijo `sites/{siteId}/` se construye siempre en servidor y el parámetro `siteId` del tenant es obligatorio. CloudFront Function rechaza traversal (`..`, `%2e`, `%2f`, `\\`, `//`) y los buckets no permiten listado; la política OAC usa `AWS:SourceArn` de la MTD.
- **Dominios**: alta normalizada y limitada a apex/`www`; prueba de propiedad con TXT propio + DNS de CloudFront; el tenant se crea con `OnDomainTakeover=reject` por defecto y no se aceptan dominios de la plataforma. Los errores de AWS no se exponen con detalles internos.
- **Contenido publicado**: render backend saneado (rich text, URLs allowlist), sin secretos ni estado del builder; CSP/security headers de CloudFront; los formularios freeform siguen en HTML/CSS/JS del artefacto con parches validados.
- **CORS público**: solo `/api/public/*` acepta orígenes de tenants, sin credenciales; el resto de la API conserva allowlist + CSRF + cookies `HttpOnly`.
- **Limpieza**: borrar funnel/dominio elimina tenants y archivos; si AWS falla la operación es reintentable y no se marca como borrada en DB hasta completar la limpieza externa.
