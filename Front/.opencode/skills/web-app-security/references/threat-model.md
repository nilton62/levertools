# Modelo de amenazas

## Para qué

Priorizar qué proteger y dónde invertir esfuerzo antes de escribir auth.

## Activos

| Activo | Impacto si se compromete |
| --- | --- |
| Sesión / cookie | Suplantación de usuario |
| Datos personales | Privacidad, legal |
| Pagos / facturación | Fraude |
| API keys / secretos | Acceso total |
| Panel admin | Escalada de privilegios |
| Uploads | Malware, XSS almacenado |

## Actores

- Anónimo en internet.
- Usuario autenticado.
- Usuario con otro rol/tenant.
- Admin comprometido.
- Insider.
- Bot/scraper.

## Superficies

- Login, registro, reset, MFA.
- URLs y parámetros.
- Formularios y uploads.
- Rutas y endpoints.
- iframes y terceros.
- Storage del navegador.
- Dependencias y build.

## STRIDE simplificado

| Amenaza | Ejemplo web |
| --- | --- |
| Spoofing | Robo de sesión, phishing |
| Tampering | Modificar ID/precio en request |
| Repudiation | Acciones sin auditoría |
| Information disclosure | Errores con stack, IDOR |
| Denial of service | Rate limit ausente |
| Elevation of privilege | Guard solo cliente |

## Ejemplo SaaS

1. Activo: suscripción y facturación.
2. Actor: usuario de otro tenant.
3. Superficie: `/api/invoices/:id`.
4. Amenaza: IDOR (leer factura ajena).
5. Control: autorización por ownership en servidor, test automatizado.

## Priorización

- Alto: auth, sesión, pagos, admin, datos personales.
- Medio: uploads, terceros, CSP.
- Bajo: cosmético sin datos.

## Checklist

- [ ] Activos identificados.
- [ ] Actores y roles definidos.
- [ ] Superficies listadas.
- [ ] Amenazas priorizadas por impacto.
- [ ] Control y test por amenaza alta.
- [ ] Riesgos aceptados documentados.
