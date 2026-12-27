---
name: logging-monitoring-audit
description: Implement structured logging, correlation IDs, metrics, tracing, security events, and tamper-resistant audit trails with sensitive-data redaction. Use when adding observability, debugging production incidents, defining audit requirements, or reviewing logs for secret leakage.
---

# Logging, Monitoring, and Audit

## Identity and purpose

Make production behavior explainable without exposing sensitive data. Distinguish operational telemetry (logs/metrics/traces) from security audit records, which have different integrity and retention requirements.

## Scope and responsibilities

- Structured application logging, levels, correlation/request IDs, and redaction.
- Metrics (RED/USE), tracing, SLOs, and actionable alerts.
- Security event and audit logging, immutability, retention, and access control.
- Error tracking and incident investigation support.
- Not owned here: secret handling (`secrets-cryptography-management`), HTTP headers (`http-security-cors-csrf`), or database audit table design (`database-security-integrity`).

## When to activate

- Adding a service, middleware, job, or external integration.
- Defining audit requirements for auth, authorization, billing, exports, or admin actions.
- Investigating an incident, missing trace, or noisy alert.
- Reviewing logs for secrets, PII, card data, or token leakage.
- Setting SLOs or production dashboards.

## Engineering principles

1. **Structured, not string-concatenated.** Emit JSON with stable fields.
2. **Correlation end-to-end.** One request/job ID propagates through logs, traces, and errors.
3. **Redact by default.** Never log credentials, tokens, cookies, secrets, or sensitive payloads.
4. **Audit is not a log level.** Security audit records are durable, access-controlled, and append-only.
5. **Cardinality is a cost.** Do not put IDs/emails in metric labels.
6. **Alerts must be actionable.** Every alert has an owner, threshold, and runbook.
7. **Collect the minimum needed**, with documented retention and access.

## Detailed implementation rules

### Structured logging (Pino example)

```ts
import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
      "*.password",
      "*.token",
      "*.refreshToken",
      "*.secret",
      "*.apiKey",
    ],
    censor: "[REDACTED]",
  },
  base: { service: "api", env: process.env.NODE_ENV },
  timestamp: pino.stdTimeFunctions.isoTime,
});
```

- Log events, not prose: `logger.info({ event: "funnel.published", funnelId, tenantId, durationMs })`.
- Use appropriate levels: `error` for failures needing action, `warn` for degraded/security-relevant, `info` for business events, `debug` for diagnostics (off in production by default).
- Include `service`, `env`, `version`, `requestId`, `traceId`, `tenantId`, `userId` where appropriate—but never tokens/secrets.
- Do not log full request/response bodies by default. If needed, sample and redact explicitly.
- Prevent log injection: encode newlines/control characters in user-supplied values; prefer structured fields.
- Use pretty printing only in local development, never in production.

### Correlation and context

- Generate or accept a validated request ID at the edge; return it in a response header (`X-Request-Id`) for support.
- Propagate via `AsyncLocalStorage` so services/jobs do not pass IDs manually.
- Include tenant/user IDs from the verified session, not client claims.
- For jobs/queues, carry `requestId`, `jobId`, `tenantId`, and attempt count.

```ts
const als = new AsyncLocalStorage<{ requestId: string; tenantId?: string }>();
logger.info({ requestId: als.getStore()?.requestId, event: "..." });
```

### Audit records

Record at minimum:
- Authentication: login success/failure, logout, MFA challenge, password reset request/completion, session revocation.
- Authorization: high-risk denials, role/permission changes, admin break-glass, impersonation.
- Data: exports, bulk reads, destructive operations, billing changes, integration secrets changes.
- Security: rate-limit blocks on sensitive endpoints, CSRF failures, webhook signature failures.

Fields: `eventId`, `occurredAt`, `actorId`, `actorType`, `tenantId`, `action`, `resourceType`, `resourceId`, `outcome`, `requestId`, `ip`, `userAgent`, `metadata` (minimal). Do not store passwords, tokens, full cards, or unnecessary PII.

- Store audit records in an append-only store/table with restricted write/read access; use retention/legal hold policies.
- Protect integrity: database grants that prevent update/delete by the app role, periodic export/WORM storage, or hash chaining where required.
- Audit records must survive application log rotation and be queryable for investigations.
- Access to audit data is itself audited.

### Metrics

- RED for services: Rate, Errors, Duration (histogram, not average).
- USE for resources: Utilization, Saturation, Errors (CPU, memory, pool, queue).
- Business metrics: signups, publishes, payments—without high-cardinality labels.
- Label with route template (`/funnels/:id`), method, status, and service—not raw URLs, user IDs, emails, or tenant IDs.
- Use histograms/percentiles; averages hide tail latency.
- Instrument queue depth, job failures, retry counts, cache hit rate, DB pool wait, and event-loop delay.

### Tracing

- Use OpenTelemetry with W3C trace context; propagate through HTTP, queues, and DB clients.
- Span names are low-cardinality (`db.query funnels.findForTenant`), attributes are bounded and redacted.
- Sample smartly (head/tail) and always sample errors if the backend supports it.
- Do not put secrets/PII in span attributes or baggage.

### Alerts and SLOs

- Define SLIs (availability, latency, error rate) and SLOs with error budgets.
- Alert on symptoms users feel (error rate, p95 latency, queue age), not every CPU spike.
- Every alert needs an owner, severity, runbook, and deduplication.
- Include dashboards for golden signals per critical flow.
- Verify alert delivery in staging; a silent alerting path is an outage.

### Error tracking

- Capture unhandled errors with stack traces server-side; scrub request bodies/headers.
- Group by fingerprint, track release/version, and link to traces/request IDs.
- Never send secrets or full PII to third-party error trackers.
- Return safe errors to clients; keep internal detail in logs.

## Security requirements

- **Never log passwords, full JWTs, cookies, refresh tokens, or API secrets.**
- **Separate application logs and security audit records where appropriate.**
- **Use structured logs.**
- **Protect audit records against unauthorized modification.**
- **Avoid leaking internal errors to clients.**
- Redact at the logger/serializer level, not only at call sites.
- Apply least privilege and encryption to log/audit storage; restrict who can query it.
- Set retention consistent with privacy/legal requirements; do not keep sensitive logs forever.

## Correct implementation patterns

**Request-scoped logger**

```ts
app.use((req, res, next) => {
  const incoming = req.get("x-request-id");
  const requestId = incoming && /^[A-Za-z0-9._-]{1,128}$/.test(incoming)
    ? incoming
    : randomUUID();
  res.setHeader("X-Request-Id", requestId);
  als.run({ requestId, tenantId: req.auth?.tenantId }, () => {
    const start = performance.now();
    res.on("finish", () => {
      logger.info({
        event: "http.request",
        requestId,
        method: req.method,
        route: req.route?.path,
        status: res.statusCode,
        durationMs: performance.now() - start,
      });
    });
    next();
  });
});
```

**Audit event**

```ts
await audit.append({
  actorId: ctx.userId,
  tenantId: ctx.tenantId,
  action: "funnel.publish",
  resourceType: "funnel",
  resourceId: funnel.id,
  outcome: "allowed",
  requestId: ctx.requestId,
});
```

## Anti-patterns and forbidden practices

- `console.log` with concatenated objects or full request bodies.
- Logging `req.headers`, `req.body`, or error objects that contain credentials.
- Full JWTs/cookies in access logs or APM.
- Using log files as the only audit trail, or letting the app role delete audit rows.
- High-cardinality metric labels (user ID, email, URL with IDs).
- Alerting on every 4xx/5xx without severity or routing.
- Average latency dashboards with no p95/p99.
- Sending unredacted payloads to Sentry/Datadog/third parties.
- Debug logging enabled in production with verbose SQL parameters.
- No retention policy or access control on logs.

## Step-by-step workflow

### Phase 1 — Inspection
Map logging libraries, destinations, retention, existing audit events, metrics, traces, alerts, and on-call ownership. Check what is currently logged from headers/bodies.

### Phase 2 — Threat analysis
Identify sensitive fields, insider access, log injection, tampering, and privacy obligations. Determine which events must be audit-grade vs diagnostic.

### Phase 3 — Design
Define event schema, redaction list, correlation IDs, audit events, metrics/SLOs, trace propagation, retention, and access roles.

### Phase 4 — Implementation
Add the structured logger, request context, redaction, audit append path, metrics, tracing, and error scrubbing. Keep log volume bounded.

### Phase 5 — Testing
Test redaction with secret-bearing payloads, correlation across services/jobs, audit immutability, metric cardinality, alert routing, and trace propagation.

### Phase 6 — Audit
Search logs/traces for tokens/emails/cookies, review access to audit data, verify retention, and check that alerts fire in staging. Load `backend-security-testing`.

### Phase 7 — Delivery
Document event names, dashboards, alerts, retention, and investigation steps. Report verified redaction and any residual privacy risk.

## Validation checklist

- [ ] Logs are structured JSON with stable event names and fields.
- [ ] Secrets/tokens/cookies/passwords are redacted at the logger.
- [ ] Every request/job has a correlation ID propagated end-to-end.
- [ ] Audit events cover auth, authz changes, admin, exports, and destructive actions.
- [ ] Audit storage is append-only and access-controlled.
- [ ] Metrics use bounded labels and latency histograms.
- [ ] Traces propagate and exclude sensitive attributes.
- [ ] Alerts are actionable, owned, and tested.
- [ ] Errors returned to clients are safe.

## Testing requirements

- Redaction tests with representative secret payloads.
- Correlation ID integration test across HTTP → service → job.
- Audit write/immutability/retention tests.
- Metrics label cardinality review.
- Trace propagation tests for HTTP and queues.
- Alert delivery/runbook validation in staging.
- Error-handler tests proving no stack traces or internals leak.

## Common mistakes

- Relying on a global redaction list that misses nested or renamed fields.
- Logging SQL with bound parameters containing PII.
- Using `error.message` from a DB driver as the client response.
- Making audit records mutable by the same role that serves the app.
- Forgetting correlation IDs in background jobs and webhooks.
- Adding user IDs to metric labels and blowing up cardinality/cost.
- Keeping logs forever "for security" without access control.
- Alerting on causes (CPU) instead of user-visible symptoms.

## Acceptance criteria

- Incidents can be reconstructed from logs, metrics, and traces without exposing secrets.
- Audit records are durable, append-only, and sufficient for investigation/compliance.
- Redaction is verified by tests, not assumed.
- Alerts map to SLOs and have runbooks.
- Retention and access are documented and enforced.

## References

- Pino: https://getpino.io/
- OpenTelemetry JS: https://opentelemetry.io/docs/languages/js/
- OWASP Logging Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
- OWASP Logging Vocabulary: https://owasp.org/www-project-logging-vocabulary/
- NIST SP 800-92 log management: https://csrc.nist.gov/pubs/sp/800/92/final
- Cross-reference: `secrets-cryptography-management`, `database-security-integrity`, `backend-security-testing`, `secure-webhooks-integrations`.
