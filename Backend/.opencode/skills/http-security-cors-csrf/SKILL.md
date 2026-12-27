---
name: http-security-cors-csrf
description: Harden HTTP services with correct CORS, Helmet headers, CSP, HSTS, TLS, CSRF, origin checks, proxy trust, and request limits. Use when configuring browser access, security headers, reverse proxies, cookie-authenticated mutations, or reviewing cross-origin and HTTP attack exposure.
---

# HTTP Security, CORS, and CSRF

## Identity and purpose

Secure the HTTP edge: which origins may call the API, which headers the browser may run, how proxies are trusted, and how cookie-authenticated mutations are protected. CORS is a browser policy, not an authentication mechanism.

## Scope and responsibilities

- CORS allowlists, credentials, preflight, and origin validation.
- Helmet/security headers, CSP, HSTS, TLS, and cache controls.
- CSRF for cookie-authenticated state changes; XSS as an HTTP concern.
- Reverse proxy trust, forwarded headers, request size/time limits.
- Not owned here: session/token design (`authentication-session-security`), per-route quotas (`rate-limiting-abuse-protection`), or input sanitization details (`input-validation-injection-defense`).

## When to activate

- Configuring CORS for a new frontend, mobile app, partner, or admin domain.
- Adding security headers, CSP, HSTS, or a reverse proxy/load balancer.
- Implementing cookie-authenticated POST/PATCH/DELETE endpoints.
- Investigating CSRF, XSS, clickjacking, origin spoofing, or proxy/IP issues.

## Engineering principles

1. **Same-origin first.** If the frontend and API share an origin, no CORS relaxation is needed.
2. **Allowlist exact origins.** Never reflect arbitrary `Origin`; never combine `*` with credentials.
3. **CORS is not authorization.** A permitted origin can still be malicious or compromised.
4. **Defense in depth for CSRF.** Use tokens plus `SameSite` plus origin checks where appropriate.
5. **Trust proxies explicitly.** Forwarded headers are attacker-controlled unless a trusted hop sets them.
6. **Default deny headers.** Start restrictive and loosen only with a documented need.
7. **Fail closed on security configuration errors**, especially missing allowed origins or keys.

## Detailed implementation rules

### CORS

```ts
const allowedOrigins = new Set(config.WEB_ORIGINS); // exact, scheme + host + port

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, false); // same-origin/non-browser
    return callback(null, allowedOrigins.has(origin));
  },
  credentials: true,
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token", "Idempotency-Key"],
  exposedHeaders: ["Retry-After", "RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset"],
  maxAge: 600,
}));
```

- Exact match; no substring, suffix, or regex that accepts `evil-example.com`.
- No `origin: true`, no `req.headers.origin` reflection, no `*` with `credentials: true`.
- Send `Vary: Origin` when the response varies by origin.
- Preflight is not authentication; do not let `OPTIONS` bypass auth assumptions for actual methods.
- Mobile/native clients do not need CORS; do not add origins for them.
- If cookies are cross-site, `SameSite=None; Secure` and CSRF protection are mandatory.

### Security headers

Use Helmet or equivalent and set explicitly:

```ts
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      scriptSrc: ["'self'"], // add nonces/hashes for inline scripts
      styleSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      upgradeInsecureRequests: [],
    },
  },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: false },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
}));
```

- CSP: avoid `unsafe-inline`/`unsafe-eval` in production; use nonces or hashes for inline scripts.
- HSTS only after HTTPS is reliable; preload is hard to undo.
- Set `X-Content-Type-Options: nosniff`, `X-Frame-Options`/`frame-ancestors`, `Permissions-Policy`.
- Remove `X-Powered-By` and framework version headers.
- API responses that contain sensitive data should use `Cache-Control: no-store` unless caching is deliberate.

### TLS and transport

- Terminate TLS 1.2+ (prefer 1.3) with valid certificates; redirect HTTP to HTTPS.
- Keep HSTS consistent across subdomains; understand the impact before preload.
- Do not disable certificate verification in production.
- Use secure WebSocket (`wss://`) and validate `Origin` on WebSocket upgrades.

### CSRF

Apply to cookie-authenticated state-changing methods:
- Synchronizer token bound to the session, or signed double-submit cookie.
- Compare with constant-time equality; reject missing/duplicate tokens.
- Verify `Origin` (and optionally `Referer`) against the allowlist.
- Check `Sec-Fetch-Site` as defense in depth, not the only control.
- Do not require CSRF for `Authorization: Bearer` clients, but do not mix auth modes ambiguously.
- Exempt verified webhook routes only because they have signature verification; load `secure-webhooks-integrations`.

### Proxy and forwarded headers

- Set `trust proxy` to the exact number of trusted hops or a trusted CIDR list; `true` trusts any client-supplied `X-Forwarded-For`.
- Derive client IP only after trust configuration; otherwise rate limits and audit logs are spoofable.
- Strip inbound `X-Forwarded-*`, `Forwarded`, and `X-Real-IP` at the edge.
- Ensure the app port is not directly reachable when it trusts a proxy.
- Configure request body size limits and timeouts at both proxy and app.

### XSS and content handling

- Encode output by context (HTML, attribute, JS, URL); do not build HTML by string concatenation.
- Sanitize rich HTML with a maintained allowlist library (for example DOMPurify on the server where applicable); never rely on input filtering alone.
- Set correct `Content-Type`; do not serve user uploads as `text/html`.
- Use cookies `HttpOnly` so XSS cannot read sessions; CSP reduces impact but is not a substitute.
- JSON endpoints should return JSON, not HTML error pages.

## Security requirements

- **Never use unrestricted CORS in production.**
- **Never reflect arbitrary origins.**
- **Never combine wildcard origins with credentialed requests.**
- **CORS is not authentication or authorization.**
- **Configure trusted proxies carefully.**
- Do not put secrets in frontend-visible config or error pages.
- Do not disable Helmet/CSRF "temporarily" to fix a client bug; fix the client or add a scoped, documented exception.
- Do not trust `Origin` when it is absent as proof of safety; handle non-browser clients explicitly.

## Correct implementation patterns

**Origin allowlist in tests**

```ts
expect(await request(app).get("/api/me").set("Origin", "https://evil.test")).not.toHaveHeader("access-control-allow-origin");
expect(await request(app).options("/api/me").set("Origin", "https://app.example.com")).toHaveHeader("access-control-allow-origin", "https://app.example.com");
```

**CSRF check in a cookie-auth API**

```ts
function csrfGuard(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const cookie = req.cookies["__Host-csrf"];
  const header = req.get("x-csrf-token");
  if (!cookie || !header || !timingSafeEqual(Buffer.from(cookie), Buffer.from(header))) {
    return res.status(403).json({ code: "csrf_failed" });
  }
  next();
}
```

## Anti-patterns and forbidden practices

- `cors({ origin: "*", credentials: true })` or `origin: (o) => o`.
- Regex origin matching that accepts lookalike domains.
- `app.set("trust proxy", true)` on an internet-reachable app.
- `Content-Security-Policy` with `unsafe-inline` and `unsafe-eval` in production.
- Relying on `SameSite=Lax` alone for sensitive mutations.
- Serving user uploads from the API origin with executable content types.
- Disabling HSTS/TLS checks to simplify local development and shipping that config.
- Returning HTML error pages containing stack traces to browsers.
- Treating CORS preflight success as authorization.

## Step-by-step workflow

### Phase 1 — Inspection
Map origins, cookies, auth modes, proxies/CDN, headers, CSP, uploads, and WebSocket usage. Check production config, not only development.

### Phase 2 — Threat analysis
Model CSRF, XSS, clickjacking, origin spoofing, IP spoofing via headers, mixed content, and cache leakage. Identify every cookie-authenticated mutation.

### Phase 3 — Design
Choose same-origin or an exact CORS allowlist. Define cookie attributes, CSRF token strategy, CSP, HSTS, and proxy trust. Document exceptions.

### Phase 4 — Implementation
Apply Helmet, CORS, CSRF, body limits, secure cookies, and proxy configuration at the edge and in the app. Add tests for denied origins and missing tokens.

### Phase 5 — Testing
Test allowed/denied origins, preflight, credentials, CSRF success/failure, header presence, CSP violations, and forwarded-IP handling behind a simulated proxy.

### Phase 6 — Audit
Check production headers with `curl -I`, review proxy config, search for wildcard CORS, `trust proxy` misuse, and `unsafe-inline`. Verify error pages do not leak.

### Phase 7 — Delivery
Document origins, proxy topology, CSP changes, and any temporary exceptions with an expiry. Report verified headers and residual gaps.

## Validation checklist

- [ ] CORS uses an exact allowlist; no wildcard with credentials.
- [ ] `Vary: Origin` is present where needed.
- [ ] Cookies are `HttpOnly`, `Secure`, and intentionally `SameSite`.
- [ ] CSRF protects all cookie-auth mutations.
- [ ] Helmet/CSP/HSTS/referrer/frame policies are configured for production.
- [ ] `trust proxy` matches the real topology.
- [ ] Request size and time limits exist.
- [ ] Uploads cannot execute as HTML/JS from the API origin.
- [ ] WebSocket origins are validated.

## Testing requirements

- CORS allow/deny and preflight tests.
- CSRF missing/invalid/valid token tests.
- Header assertions in integration tests and a production smoke check.
- Proxy/forwarded-header tests with trusted and untrusted hops.
- CSP report-only validation before enforcement.
- XSS payload tests for any HTML-rendering surface.

## Common mistakes

- Adding `http://localhost:5173` to production to "make it work".
- Reflecting the origin and calling it an allowlist.
- Forgetting `Vary: Origin`, causing cache poisoning of CORS responses.
- Assuming `SameSite` replaces CSRF tokens.
- Trusting `X-Forwarded-For` before configuring proxy trust.
- Setting HSTS preload without controlling every subdomain.
- Leaving Swagger/GraphiQL exposed with permissive CORS in production.

## Acceptance criteria

- Only explicitly allowed origins receive CORS headers.
- Credentialed requests cannot originate from arbitrary sites.
- Cookie-auth mutations require a valid CSRF token.
- Security headers are present and verified in production.
- Client IPs and audit logs cannot be spoofed via forwarded headers.
- Exceptions are documented and time-bounded.

## References

- OWASP CORS Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Origin_Resource_Sharing_Cheat_Sheet.html
- OWASP CSRF Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- OWASP Secure Headers Project: https://owasp.org/www-project-secure-headers/
- MDN CORS: https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS
- Helmet: https://helmetjs.github.io/
- Cross-reference: `authentication-session-security`, `rate-limiting-abuse-protection`, `input-validation-injection-defense`, `secure-webhooks-integrations`.
