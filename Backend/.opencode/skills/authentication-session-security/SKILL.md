---
name: authentication-session-security
description: Implement and review enterprise authentication with Argon2id, opaque sessions or validated JWTs, HttpOnly cookies, refresh rotation, CSRF, password recovery, revocation, and brute-force defenses. Use when adding login/register/logout, session storage, token handling, password reset, MFA, or reviewing auth flows.
---

# Authentication and Session Security

## Identity and purpose

Own proof of identity and session lifecycle. Authentication must be server-verifiable, revocable where required, resistant to replay and theft, and free of token storage anti-patterns.

## Scope and responsibilities

- Password hashing, login, registration, logout, session issuance and revocation.
- Opaque server sessions vs JWT; refresh rotation and reuse detection.
- Cookie attributes, CSRF integration, password recovery, email verification.
- Brute-force defense and account security. MFA/WebAuthn at a design level.
- Not owned here: role/permission policy (`authorization-access-control`), CORS/headers (`http-security-cors-csrf`), generic rate limiting (`rate-limiting-abuse-protection`).

## When to activate

- Any change to login, register, logout, refresh, password reset, or session storage.
- Choosing between sessions and JWTs, or adding a new client (SPA, mobile, partner).
- Reviewing cookie settings, CSRF, token validation, or session revocation.
- Investigating account takeover, fixation, replay, or enumeration risk.

## Engineering principles

1. **Prefer server-managed opaque sessions** for first-party web apps: simple revocation, no token parsing pitfalls, no client-side token storage.
2. **Cookies are the transport for browser sessions**, not `localStorage` or `sessionStorage`.
3. **Hash passwords with Argon2id** using a maintained library and tuned parameters.
4. **Rotate refresh credentials** and detect reuse; a stolen token must become useless.
5. **Fail generically.** Do not reveal whether an email exists or which factor failed.
6. **Revocation is a feature.** Logout, password change, role change, and suspicious activity must invalidate sessions.
7. **Never invent cryptography or token formats.**

## Detailed implementation rules

### Password storage

Use `argon2` (node-argon2) or an equivalent audited implementation with Argon2id. OWASP's minimum guidance is Argon2id with `m=19456` KiB, `t=2`, `p=1`; tune upward based on hardware and measure. Store the full encoded hash (algorithm, params, salt). Rehash on login when parameters change.

```ts
import argon2 from "argon2";

const hash = await argon2.hash(password, {
  type: argon2.argon2id,
  memoryCost: 19456, // 19 MiB, OWASP minimum; tune upward
  timeCost: 2,
  parallelism: 1,
});
const valid = await argon2.verify(hash, candidate);
```

- Enforce a minimum length (12+ recommended) and block known-breached passwords where feasible; do not impose cryptic composition rules.
- Cap password length to prevent DoS (for example 1,024 bytes) and reject null bytes.
- Never log, email, or return passwords. Compare with constant-time verification provided by the library.
- If a user does not exist, still perform a dummy verification to reduce timing differences.

### Sessions (preferred)

- Generate at least 128 bits of CSPRNG entropy (`crypto.randomBytes(32)`), base64url-encode it.
- Store only a SHA-256 hash of the token server-side, plus user ID, tenant, created/expiry, last-used, IP/user-agent metadata, and revocation state.
- Rotate the session ID on privilege change (login, MFA completion) to prevent fixation.
- Set absolute and idle timeouts. Provide "revoke all sessions" and per-device revocation.
- Store session lookup in a shared store (Redis/Postgres) for horizontal scaling.

```ts
const token = randomBytes(32).toString("base64url");
const tokenHash = createHash("sha256").update(token).digest("hex");
await sessions.create({ tokenHash, userId, tenantId, expiresAt });
```

### Cookies

```ts
res.cookie("__Host-session", token, {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000,
});
```

- `HttpOnly` always; `Secure` always outside local HTTP development.
- `SameSite=Lax` is a sensible default; `Strict` for high-risk admin actions. `None` requires `Secure` and explicit CSRF protection.
- Use `__Host-` prefix when possible (Secure, Path=/, no Domain).
- Set cookie `Max-Age`/`Expires` consistently with server expiry.
- Do not put JWTs, refresh tokens, or PII in non-HttpOnly cookies.

### JWT (only when justified)

Use `jose` with an explicit algorithm allowlist. Validate signature, `alg`, `iss`, `aud`, `exp`, `nbf`, and clock tolerance. Reject `none` and unexpected algorithms. Keep access tokens short-lived (minutes). A signed JWT is **not encrypted**; use JWE only if confidentiality is actually required, and still avoid putting secrets in claims.

```ts
const { payload } = await jwtVerify(token, publicKey, {
  algorithms: ["RS256"],
  issuer: "https://auth.example.com",
  audience: "api",
  clockTolerance: 5,
});
```

Opaque sessions are generally better for revocable browser auth. If JWTs are required, maintain a revocation/denylist strategy for high-risk actions and never treat a long-lived JWT as a session.

### Refresh rotation and replay detection

- Refresh tokens are single-use. On use, atomically mark the old token consumed and issue a new one in the same family.
- If a consumed token is presented again, revoke the entire family and require re-authentication.
- Bind refresh tokens to a server-side record (hashed), with absolute expiry and device metadata.
- Do not extend refresh lifetime indefinitely via sliding windows without a hard cap.

### CSRF

Cookie-authenticated state-changing requests need CSRF defense:
- Synchronizer token stored server-side and sent to the client, or a signed double-submit token.
- Verify `Origin`/`Sec-Fetch-Site` as defense in depth.
- Do not rely on `SameSite` alone for sensitive operations.
- Exempt only truly safe methods (`GET`, `HEAD`, `OPTIONS`) and verified webhook endpoints with their own signatures.
- Load `http-security-cors-csrf` for header/CORS details.

### Password recovery and email verification

- Generate a random single-use token (32 bytes), store only its hash, tie it to the user and purpose, and expire it quickly (15–60 minutes).
- Invalidate on use, password change, or a new request.
- Always return the same response whether or not the email exists.
- Do not put sensitive data in the reset URL beyond the token; use HTTPS.
- Rate-limit by IP and account, and alert on repeated requests.

### Brute force and account security

- Rate-limit login by IP, account identifier, and device signals; use exponential backoff or progressive delays.
- Avoid permanent account lockout that enables denial of service; prefer temporary throttling and notifications.
- Require re-authentication for sensitive changes (email, password, MFA, API keys).
- Support MFA (TOTP/WebAuthn) for privileged roles; store recovery codes hashed.
- Log auth events without credentials; load `logging-monitoring-audit`.

## Security requirements

- **Never store authentication tokens in `localStorage` or `sessionStorage`.**
- **Prefer revocable server-managed sessions.**
- **If JWT is used, validate signature, algorithm, issuer, audience, and expiration.**
- **Use `Secure`, `HttpOnly`, and appropriate `SameSite` cookies.**
- **Implement CSRF protection for cookie-authenticated state-changing requests.**
- **Never describe ordinary signed JWTs as encrypted.**
- **Protect refresh tokens against theft and replay** with rotation and reuse detection.
- Never log passwords, tokens, cookies, or reset links.
- Use generic error messages and constant-time comparisons where applicable.

## Correct implementation patterns

**Login flow**

1. Parse and validate input; apply rate limit and generic errors.
2. Look up user; if absent, perform dummy Argon2 verification.
3. Verify Argon2id hash; on failure record a security event and return generic `401`.
4. If MFA is enabled, issue a short-lived challenge, not a full session.
5. Rotate session ID, persist hashed session, set `HttpOnly` cookie.
6. Return only `{ user, workspace }` — never the session token.

**Logout**

```ts
await sessions.revokeByTokenHash(hash(cookieValue));
res.clearCookie("__Host-session", { path: "/", secure: true, httpOnly: true, sameSite: "lax" });
return res.status(204).end();
```

Logout must revoke server-side even if the cookie deletion fails.

## Anti-patterns and forbidden practices

- Tokens in `localStorage`/`sessionStorage`, URL query strings, or response bodies.
- Storing plaintext session or refresh tokens in the database.
- `SameSite=None` without CSRF protection or with wildcard CORS credentials.
- Accepting `alg: none`, trusting the `alg` header, or skipping `aud`/`iss`.
- Calling a signed JWT "encrypted" or putting secrets in claims.
- Long-lived access tokens with no revocation path.
- Password reset tokens that are reusable, predictable, or never expire.
- Revealing "email not found" or detailed login failure reasons.
- Rolling custom password hashing, token generation, or MFA crypto.
- Permanent account lockout as the only brute-force defense.

## Step-by-step workflow

### Phase 1 — Inspection
Map all auth entrypoints, session stores, cookie settings, token types, clients, revocation paths, and password reset flows. Check for tokens in browser storage.

### Phase 2 — Threat analysis
Model threats: credential stuffing, phishing, session theft, fixation, CSRF, replay, enumeration, reset poisoning, MFA bypass, and insider access. Identify trust boundaries and token lifetimes.

### Phase 3 — Design
Choose opaque sessions or JWT with justification. Define cookie attributes, CSRF strategy, rotation, revocation triggers, timeouts, and recovery. Record the decision.

### Phase 4 — Implementation
Implement Argon2id, generic errors, server-side session records, cookie helpers, CSRF middleware, rotation with atomic compare-and-set, and audit events.

### Phase 5 — Testing
Test valid/invalid/unknown users, lockout/rate limits, session fixation, logout revocation, refresh reuse, CSRF, reset expiry/reuse, cookie flags, and MFA flows. Load `backend-security-testing`.

### Phase 6 — Audit
Search for storage APIs, token logging, weak cookie flags, missing `aud`/`iss`, unbounded sessions, and reset token leaks. Review dependency advisories.

### Phase 7 — Delivery
Document session lifetime, revocation behavior, cookie/CSRF requirements, migration for existing sessions, and residual risks.

## Validation checklist

- [ ] Passwords use Argon2id with tuned parameters and rehash-on-login.
- [ ] No auth token is stored in browser storage or returned in JSON.
- [ ] Cookies are `HttpOnly`, `Secure`, correctly scoped, and `SameSite` is deliberate.
- [ ] Cookie-auth mutations have CSRF protection.
- [ ] Session IDs rotate on login/privilege change; logout revokes server-side.
- [ ] Refresh tokens rotate and reuse revokes the family.
- [ ] JWTs validate signature, algorithm, issuer, audience, and expiry.
- [ ] Login/reset responses do not enumerate users.
- [ ] Brute-force protection exists beyond a single in-memory counter.
- [ ] Sensitive changes require re-authentication.

## Testing requirements

- Auth integration tests for success, failure, and unknown-user timing behavior.
- Cookie attribute and CSRF tests.
- Session fixation, expiry, idle timeout, and revocation tests.
- Refresh rotation and reuse-detection tests.
- Password reset single-use/expiry tests.
- Rate-limit and lockout tests in a distributed setup.
- Authorization tests after role/tenant changes (load `authorization-access-control`).

## Common mistakes

- Hashing with bcrypt when Argon2id is available, or using weak Argon2 parameters.
- Setting `SameSite=None` in development and forgetting it in production.
- Storing the session token rather than its hash.
- Forgetting to rotate the session after login.
- Treating JWT validation as authorization.
- Using a refresh token as an access token, or never expiring it.
- Clearing the cookie but leaving the session valid.
- Returning different errors for wrong password vs unknown email.
- Assuming HTTPS locally makes `Secure` cookies work; test on localhost carefully.

## Acceptance criteria

- Credentials are verified with Argon2id and never logged.
- Browser sessions use secure cookies and are revocable.
- CSRF protection covers all cookie-authenticated mutations.
- Token theft/replay is detectable and contained.
- Account recovery and brute-force defenses are safe and non-enumerating.
- The chosen mechanism is documented with its trade-offs.

## References

- OWASP Authentication Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP Session Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP CSRF Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- RFC 9700 OAuth 2.0 Security BCP: https://www.rfc-editor.org/rfc/rfc9700
- node-argon2: https://github.com/ranisalt/node-argon2
- jose: https://github.com/panva/jose
- Cross-reference: `authorization-access-control`, `http-security-cors-csrf`, `rate-limiting-abuse-protection`, `logging-monitoring-audit`, `backend-security-testing`.
