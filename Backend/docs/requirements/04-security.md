# Requisitos de seguridad

Aplicar OWASP ASVS nivel 2 como objetivo mínimo y OWASP API Security Top 10 como checklist. La seguridad es un requisito de aceptación, no una fase final.

## Superficie y controles

| Superficie | Riesgo principal | Control obligatorio |
| --- | --- | --- |
| Login/registro/reset/verificación | Credential stuffing, enumeración, fuerza bruta de OTP, abuso de correo | Argon2id, rate limit distribuido, errores genéricos, CSRF, OTP HMAC con expiración e intentos limitados |
| API autenticada | BOLA/IDOR, escalada | Tenant/ownership en cada query; RBAC central |
| Builder | XSS almacenado, masas de datos | Zod + sanitización + límites + allowlist de bloques |
| Publicación | Contenido malicioso, URL hijack | Snapshot validado, dominio verificado, CSP |
| Dominios | Secuestro, SSRF DNS | Normalización, verificación DNS real, reservados, TLS |
| Integraciones | Robo de tokens, SSRF | OAuth+PKCE, cifrado AEAD, allowlist de URLs, timeouts |
| Webhooks | Forgery, replay, duplicados | HMAC, timestamp, idempotencia, dedupe |
| IA | Prompt injection, fuga de datos, abuso de coste | JSON schema, moderación, cuotas, sin claves en cliente |
| Uploads | Malware, path traversal, XSS | Tamaño, magic bytes, reencode, S3 privado |
| Observabilidad | Fuga de secretos/PII | Redacción, acceso restringido, retención |

## Validación de entrada

- Zod en cada frontera: body, query, params, headers relevantes, webhooks, colas, configuración.
- Objetos `.strict()` para comandos; rechazar campos desconocidos cuando el contrato es cerrado.
- Límites: JSON 1 MB (AI prompt 8 KB), profundidad 20, arrays máximos según recurso, uploads 10 MB (imágenes).
- Rechazar `__proto__`, `constructor`, `prototype`; no hacer spread de `req.body` a modelos.
- No aceptar `workspaceId`, `userId`, `role`, `ownerId`, `isAdmin`, `plan`, `conversions`, `visitors` desde el cliente para decisiones.
- Validar URLs: solo `https:`, rutas internas `/` o `#`; rechazar `javascript:`, `data:` no controlado, `file:`, credenciales en URL y puertos no estándar.

## Inyección

- SQL siempre parametrizado; identificadores dinámicos (sort/column) solo por allowlist.
- Prohibido `sql.raw` con input; `ORDER BY ${...}` solo con valor mapeado.
- NoSQL no aplica al MVP, pero prohibir operadores `$` en payloads si se añade.
- Comandos: evitar `exec`; si es imprescindible, `execFile`/`spawn` con array y `shell:false`.
- Sin `eval`, `new Function`, templates ejecutables ni deserialización insegura.
- ReDoS: límites de longitud y regex lineales; no regex del usuario.

## XSS y contenido enriquecido

- Sanitizar HTML con `sanitize-html` 2.18.2 antes de guardar y antes de publicar; allowlist de tags/atributos.
- Permitir solo: `b`, `strong`, `i`, `em`, `s`, `del`, `u`, `span`, `font`, `br`, `a`; atributos `style`, `color`, `href`, `target`, `rel`, `title`.
- Estilos permitidos: color, font-size, gradiente de texto y text-shadow. Nada de `url()`, `expression()`, `position`, `behavior`.
- Enlaces: `https:`, rutas internas o `#`; `rel="noopener noreferrer"` si `target="_blank"`.
- Página pública con CSP estricta; no `unsafe-inline`/`unsafe-eval`.
- Nunca renderizar HTML de usuario sin sanitizar; escapar en JSON/errores.

## CORS, cabeceras y CSRF

- CORS con allowlist exacta (`https://app.levertools.com`, staging); nunca `*` con credenciales ni reflexión de origen.
- `Vary: Origin`; preflight cache moderado; `credentials: true` solo si es necesario.
- Helmet: CSP, HSTS (tras validar HTTPS), `nosniff`, `frame-ancestors 'none'`, `Referrer-Policy`, `Permissions-Policy`.
- `X-Powered-By` deshabilitado.
- `trust proxy` con número exacto de saltos o CIDRs; no `true` en internet.
- CSRF obligatorio en mutaciones con cookie; ver `03-auth-tenancy.md`.
- Cookies `HttpOnly`, `Secure`, `SameSite`; `__Host-` en producción.

## Rate limiting y abuso

| Endpoint | Límite propuesto |
| --- | --- |
| Login | 5/min por IP + 10/hora por cuenta |
| Register | 5/hora por IP + verificación/CAPTCHA tras umbral |
| Verify email / reset con OTP | 10 intentos / 15 min por IP + cuenta |
| Resend verification / forgot | 3 / 15 min por cuenta + 10/hora por IP |
| OTP | 6 dígitos, expiración 10/15 min, máximo 5 intentos, reenvío mínimo 60 s |
| AI landing | 5/min y 20/hora por usuario; cuota diaria por plan |
| AI block | 20/min por usuario |
| Publish | 10/hora por workspace |
| Domain verify | 10/hora por dominio |
| API general | 300/min por usuario/IP |
| Webhooks entrantes | 600/min por proveedor/IP; fallos de firma 20/min |

- Redis compartido y atómico (`rate-limiter-flexible`/`rate-limit-redis`), nunca memoria por proceso.
- `429` con `Retry-After` y código `rate_limited`.
- Fail closed en auth/pagos; fail open documentado solo en lecturas de bajo riesgo.
- IPv6 normalizado a `/64`; IP de proxy solo tras `trust proxy`.
- Límites de concurrencia/cola para exports, publicación, IA y emails.

## Secretos y criptografía

- Env validado con Zod al arranque; no valores por defecto inseguros.
- Secretos en gestor (Vault/Secrets Manager) o secretos de orquestador; `.env` solo local y gitignored.
- AES-256-GCM para tokens de integración/credenciales; IV 12 bytes aleatorio; AAD con workspace/integración; tag verificado.
- Argon2id para contraseñas; SHA-256/HMAC para tokens de alta entropía.
- OTP de auth (implementado): HMAC-SHA256 con `SESSION_SECRET`, código en claro nunca en DB ni logs, propósito ligado al hash, un solo código activo por usuario/propósito.
- Resend (implementado): `RESEND_API_KEY` solo en gestor de secretos/entorno; `MAIL_FROM` de dominio verificado con SPF/DKIM/DMARC; nunca exponer la API key al cliente ni en logs.
- Claves separadas por propósito y versionadas (`keyId`); rotación documentada.
- `timingSafeEqual` para comparar secretos/firmas.
- Nunca loguear `Authorization`, `Cookie`, `Set-Cookie`, passwords, tokens, códigos OTP, API keys ni prompts con PII.

### Verificación de correo y recuperación con OTP (implementado 2026-12-24)

Ver especificación completa en [`11-auth-email-codes.md`](11-auth-email-codes.md). Controles obligatorios al implementar:

- Registro sin sesión hasta verificar email; login de cuenta no verificada con contraseña correcta devuelve `403 email_not_verified` sin cookie.
- OTP de 6 dígitos generado con CSPRNG, guardado como HMAC-SHA256, expiración 10 min (verificación) / 15 min (reset), máximo 5 intentos y reenvío mínimo 60 s.
- Verificación/consumo en transacción con bloqueo de fila; un código no puede reutilizarse ni servir para otro propósito.
- Respuestas genéricas y timing similar en forgot/resend/errores de código; no filtrar existencia de cuentas.
- `reset-password` exitoso revoca todas las sesiones del usuario y limpia cookie.
- `verify-email` y `verify-email/resend` exentos de CSRF por ser rutas públicas de auth sin sesión; no ampliar la exención a otras rutas.
- Fallo de Resend en registro: `503 email_delivery_failed` y compensación de la creación; en forgot/resend: log operativo y respuesta `202` genérica.
- Códigos, hashes y API keys nunca en logs, respuestas de error ni auditoría.

## Webhooks

### Entrantes

- Capturar raw body antes de parsear JSON.
- Verificar HMAC con el esquema exacto del proveedor; comparación timing-safe.
- Rechazar timestamp fuera de tolerancia (±5 min) y firmas ausentes/múltiples.
- Deduplicar por `provider + eventId` con constraint único.
- Responder 2xx rápido; persistir y encolar; worker idempotente.
- Validar schema del evento; mapear a workspace por conexión/account, no por payload.

### Salientes

- Firmar `timestamp.body` con HMAC-SHA256; incluir `eventId`, `eventType`, `createdAt`, `apiVersion`.
- Secretos por endpoint cifrados; rotación con ventana de solapamiento.
- Timeouts, reintentos exponenciales con jitter, límite de intentos, respetar `Retry-After`.
- SSRF: solo `https`, resolver DNS y bloquear loopback/privadas/link-local/metadata; no seguir redirecciones sin revalidar.
- Entregas al menos una vez; consumidor idempotente.

## IA

- Las skills de generaci?n son contenido trusted versionado en `content/skills/` y sincronizado a DB; el cliente solo env?a IDs de skills publicadas y nunca el system prompt.
- Validar IDs activos/seleccionables, aplicar skills obligatorias en servidor, limitar a 4 seleccionables y guardar las versiones usadas en `ai_generations`.

- Llamada solo desde servidor; el frontend nunca ve la API key.
- Structured Outputs/JSON Schema; validar con Zod y allowlist de bloques.
- System prompt con límites claros; tratar prompt del usuario como no confiable (prompt injection).
- Moderación de entrada/salida; no enviar datos de otros tenants; minimizar PII.
- Timeout 30–60 s; límite de tokens/coste; cuota por plan; circuito ante fallos.
- Guardar prompt/proposal con retención limitada; no loguear contenido completo por defecto.
- Rechazar HTML/CSS/JS, iframes, scripts, URLs no seguras y más de 20 bloques.

## Uploads

- `multipart/form-data`, tamaño máximo 10 MB (imagen), 1 archivo por request inicialmente.
- Detectar MIME real con `file-type`; allowlist JPEG/PNG/WebP/AVIF; reencode con librería de imágenes.
- Nombre generado; nunca usar el nombre del cliente para la ruta.
- Guardar en S3 privado; servir con URL firmada o CDN; `Content-Disposition` seguro.
- SVG solo si se sanitiza o se sirve como descarga; por defecto rechazar.
- Antivirus/escaneo si el entorno lo permite; no ejecutar archivos.

## Auditoría

Auditar sin secretos:

- login éxito/fallo, logout, reset, cambio de contraseña, MFA.
- verificación de email/códigos OTP: envío, reenvío, verificación, fallo y reset (implementado; sin códigos ni hashes).
- cambios de rol/miembros, break-glass, impersonation.
- crear/editar/borrar/publicar/duplicar funnel.
- alta/verificación/borrado de dominio, cambio de principal.
- conectar/desconectar integración, cambio de secreto webhook.
- exportaciones, lecturas masivas, borrados y operaciones destructivas.
- denegaciones de autorización de alto riesgo, CSRF y firmas inválidas.

Campos: `eventId`, `occurredAt`, `actorId`, `workspaceId`, `action`, `resourceType`, `resourceId`, `outcome`, `requestId`, `ip`, `userAgent`, `metadata` mínimo. Append-only, acceso restringido, retención definida.

## Dependencias y supply chain

- Lockfile y `npm ci`; `npm audit`/OSV en CI; Dependabot/Renovate.
- Revisar scripts de instalación y paquetes nuevos; evitar dependencias innecesarias.
- SBOM por release; tokens de publicación de corta duración.
- No ejecutar `npm audit fix --force` sin revisión.

## Criterios de aceptación de seguridad

- [ ] No hay tokens en `localStorage`/`sessionStorage` ni en logs.
- [x] OTP/Resend (implementado): códigos hasheados, un solo uso, expiración e intentos limitados; sin enumeración; reset revoca sesiones; códigos nunca en logs.
- [ ] Toda mutación cookie-auth exige CSRF.
- [ ] Toda query de recurso filtra workspace y verifica permisos.
- [ ] SQL parametrizado y sort/filtros por allowlist.
- [ ] Contenido enriquecido sanitizado en escritura y publicación.
- [ ] Rate limits distribuidos en auth, IA, publicación y webhooks.
- [ ] Secretos cifrados/rotables; ninguno en repo.
- [ ] Webhooks verifican firma, timestamp y duplicados.
- [ ] Uploads validan contenido real y se sirven de forma segura.
- [ ] Auditoría append-only para acciones sensibles.
- [ ] Pruebas de seguridad de `09-testing-acceptance.md` en verde.
