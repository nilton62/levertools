# Requisitos no funcionales

Objetivos para el MVP; ajustar con métricas reales, no reducir seguridad para cumplirlos.

## Rendimiento

| Operación | Objetivo p95 |
| --- | --- |
| Lecturas simples (funnel, settings, dashboard cacheado) | < 300 ms |
| Escrituras (PATCH funnel, crear dominio) | < 500 ms |
| Publicar (sin render pesado) | < 2 s |
| IA landing | < 30 s (timeout 60 s) |
| IA block | < 10 s |
| Página pública cacheada | < 200 ms TTFB en CDN |

- Medir en servidor con datos realistas; no confundir tiempo de red del cliente.
- Evitar N+1, consultas sin índice y payloads sin límite.
- Streaming para exports grandes; no cargar todo en memoria.
- Pool de PostgreSQL dimensionado por instancia y base; timeouts de conexión/statement.
- Respuestas JSON razonables; compresión en proxy/CDN si aplica.

## Escalabilidad inicial

Supuestos de capacidad para diseñar, no límites duros:

- 1.000 workspaces, 10.000 funnels, 100.000 leads/mes.
- 100 req/s sostenidas, picos 500 req/s.
- 2–4 instancias stateless detrás de balanceador.
- Redis y PostgreSQL gestionados con backup.
- Objetos en S3 compatible; CDN para públicas.

Diseñar para escalar horizontalmente: sesiones en DB, rate limit en Redis, jobs en BullMQ, sin estado local.

## Disponibilidad y recuperación

- Disponibilidad objetivo: 99.9 % mensual (sin contar mantenimiento planificado).
- RPO: ≤ 15 minutos (PITR/WAL).
- RTO: ≤ 4 horas para restaurar servicio y datos.
- Backups automáticos diarios + WAL continuo; cifrados y en distinta cuenta/región.
- Restauración probada trimestralmente; registrar tiempo y verificación.
- Migraciones con backup previo y rollback/roll-forward documentado.
- Health checks: `/api/health` (proceso) y `/api/ready` (DB/Redis críticos).
- Apagado graceful: dejar de aceptar, drenar, cerrar pools/colas, salir.

## Límites y cuotas

| Recurso | Límite propuesto |
| --- | --- |
| Body JSON | 1 MB |
| Body IA | 8 KB |
| Upload imagen | 10 MB; JPEG/PNG/WebP/AVIF |
| Pasos por funnel | 20 |
| Bloques por paso | 100 |
| Profundidad de bloques | 5 |
| Texto por campo | 2.000 caracteres |
| Bloques IA | 20 |
| Dominios por workspace | según plan (free 1, pro 5, agency 20) |
| Funnels por workspace | 500 |
| Sesiones activas por usuario | 10 |
| Códigos OTP de auth | 6 dígitos; 10/15 min; 5 intentos; reenvío 60 s |

- Límites configurables por entorno/plan; devolver `422`/`429` claros.
- No permitir payloads que agoten memoria/CPU; límites de profundidad y arrays.

## Observabilidad

- Logs JSON con Pino: `service`, `env`, `version`, `requestId`, `traceId`, `workspaceId`, `userId`, `event`, `durationMs`, `status`.
- Redacción de `authorization`, `cookie`, `set-cookie`, passwords, tokens, códigos OTP, API keys y prompts.
- Métricas RED (rate, errors, duration) y USE (CPU, memoria, pool, colas).
- Histogramas p95/p99; no promedios.
- Trazas OpenTelemetry con contexto W3C, propagadas a HTTP/DB/Redis/colas.
- Alertas accionables: errores 5xx, latencia, colas atascadas, fallos de publicación, rate limit, backups.
- Audit trail separado de logs; append-only y acceso restringido.
- No usar IDs/emails como labels de métricas de alta cardinalidad.

## Seguridad operativa

- TLS 1.2+ en tránsito; cifrado en reposo en DB/S3/backups.
- Secretos en gestor; rotación documentada; mínimo privilegio.
- Contenedores non-root, filesystem read-only si es posible, límites de CPU/memoria. Docker solo para API; PostgreSQL externo en `../DB`; Redis opcional/futuro (ver `10-docker-runtime.md`).
- Dependencias auditadas y lockfile; SBOM por release.
- CI con SAST, secret scanning, dependency scan y tests de seguridad.
- No exponer Swagger/OpenAPI en producción sin auth.
- Acceso a producción con MFA, auditado y sin cuentas compartidas.

## Privacidad y cumplimiento

- Datos en UE por defecto; transferencias documentadas.
- Minimizar PII: no guardar IP completa en analytics; no loguear cuerpos.
- Base legal/consentimiento para leads; campo `consent` obligatorio cuando aplique.
- Derechos: exportación y borrado por workspace/usuario; retención definida.
- Política de retención: leads según workspace, auditoría ≥ 1 año, logs 30–90 días, backups 30 días.
- DPA con proveedores (hosting, email — incluido Resend para OTP de auth —, IA, S3) antes de producción.
- No entrenar modelos con datos de clientes sin consentimiento explícito.

## Accesibilidad y API

- Errores con `message` claro en español; el frontend los anuncia con `aria-live`.
- Códigos estables para clientes; no depender de texto para lógica.
- Respuestas consistentes y documentadas; no cambios silenciosos.
- Fechas ISO y zonas IANA; dinero en centavos.

## Calidad y entrega

- Typecheck, lint, tests y build en CI; bloquear merge si falla.
- Cobertura de seguridad, no solo de líneas.
- Migraciones revisadas y probadas en snapshot.
- Feature flags para IA/publicación/dominios si el riesgo lo justifica.
- Runbooks: incidente de auth, fuga de secretos, caída de DB/Redis, publicación rota, abuso de IA.
- Postmortems sin culpa para incidentes Sev1/Sev2.

## Criterios de aceptación

- [ ] p95 dentro de objetivos con carga representativa.
- [ ] Backups y restauración probados; RPO/RTO documentados.
- [ ] Logs no contienen secretos ni PII innecesaria.
- [ ] Alertas de errores, latencia y colas configuradas.
- [ ] Límites de payload/consulta aplicados.
- [ ] CI bloquea vulnerabilidades críticas y tests de seguridad fallidos.
- [ ] Retención y borrado de datos implementados.
