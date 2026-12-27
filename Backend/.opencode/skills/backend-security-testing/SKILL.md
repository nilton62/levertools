---
name: backend-security-testing
description: Build automated security tests for authentication, authorization, tenant isolation, injection, CSRF, rate limiting, sessions, webhooks, and destructive operations. Use when adding security-sensitive features, reviewing test coverage, preparing for a pentest, or fixing a vulnerability.
---

# Backend Security Testing

## Identity and purpose

Prove security controls with executable evidence. A control that is not tested is an assumption; a finding is not fixed until a regression test fails on the old code and passes on the new.

## Scope and responsibilities

- Security test design across unit, integration, contract, and end-to-end layers.
- Authorization matrices, IDOR/BOLA, tenant isolation, privilege escalation.
- Auth/session/CSRF/rate-limit/webhook/injection/destructive-operation tests.
- SAST, DAST, secret scanning, dependency scanning, and CI gates.
- Test infrastructure: isolated DBs, deterministic fixtures, no production data.
- Not owned here: the controls themselves (load the relevant security skill).

## When to activate

- Adding/changing authentication, authorization, tenancy, payments, exports, uploads, or webhooks.
- Fixing a vulnerability (always add a regression test).
- Preparing for a penetration test, audit, or compliance review.
- Reviewing whether security claims are backed by tests.
- Setting up CI security gates.

## Engineering principles

1. **Test the negative path.** Denied, malformed, expired, replayed, and cross-tenant cases matter most.
2. **Use real infrastructure where semantics matter.** In-memory fakes miss SQL constraints, RLS, transactions, and locks.
3. **Isolate tests.** Unique tenants/users per test; no shared mutable state; no production data.
4. **Assert the security property, not the implementation detail.** "Tenant B cannot read A's funnel" beats mocking a policy call.
5. **One regression test per finding.** Reproduce, fix, keep the test.
6. **Evidence over claims.** Record what ran, against what commit, with what result.
7. **CI must fail closed.** Security tests are not optional or flaky-by-default.

## Detailed implementation rules

### Test layers

- **Unit:** pure policy functions, validators, signature verification, token parsing, error mapping.
- **Integration:** HTTP → app → real Postgres/Redis (Testcontainers or disposable DB), including middleware and transactions.
- **Contract:** OpenAPI schema, status codes, error shapes, webhook signatures.
- **E2E:** critical flows with real auth cookies and browser/API client.
- **DAST/SAST:** complementary, not a substitute for targeted tests.

Use the project's runner (Vitest, `node:test`, Jest). Do not add a second runner without a reason. Use `supertest`/`fetch` against the real app instance.

### Authorization matrix

For each resource, test actor × action × ownership × tenant:

```ts
const cases = [
  { actor: memberA, resource: funnelAOwnedByOther, action: "update", status: 403 },
  { actor: adminA, resource: funnelB, action: "read", status: 404 },
  { actor: ownerA, resource: funnelA, action: "publish", status: 200 },
  { actor: anon, resource: funnelA, action: "read", status: 401 },
];
```

Cover:
- Horizontal escalation: same role, another user's object.
- Vertical escalation: member attempting admin actions.
- Tenant boundary: valid ID from tenant B.
- Nested resources: step from another funnel/tenant.
- Batch endpoints: mixed-tenant ID lists must fail atomically.
- Exports/downloads/signed URLs.
- Jobs/queues with forged tenant/actor payloads.
- Revoked roles and expired sessions.

### IDOR/BOLA tests

Create two tenants and two users. Capture real IDs. Attempt read/update/delete/list/export with the other identity. Assert no data and no existence leak. Do the same for parent-child paths and indirect references.

### Authentication and session tests

- Login success/failure/unknown user with generic errors.
- Cookie flags (`HttpOnly`, `Secure`, `SameSite`, path/domain).
- Session fixation: ID changes on login.
- Idle/absolute expiry.
- Logout revokes server-side even if the cookie is replayed.
- Password change revokes other sessions.
- Refresh rotation and reuse detection revokes the family.
- CSRF: missing/invalid/valid token on cookie-auth mutations.
- Password reset: single-use, expiry, no enumeration, token hashed at rest.
- Rate limiting: IP/account, distributed behavior, Redis outage policy.

### Injection and input tests

- SQL injection payloads in every string field, filter, and sort parameter.
- NoSQL operator injection (`$ne`, `$gt`) and prototype pollution (`__proto__`, `constructor`).
- Command injection for any spawn/exec path.
- XSS payloads for HTML/JSON/error rendering.
- SSRF: localhost, `127.0.0.1`, `::1`, private ranges, metadata IP, redirects, DNS rebinding cases.
- Path traversal (`../`, encoded variants, absolute paths) and upload MIME/extension spoofing.
- Oversized/deep JSON, array bombs, ReDoS strings.
- Mass assignment: send `role`, `tenantId`, `ownerId`, `price`, `isAdmin` and assert they are ignored/rejected.

### Database integrity tests

- Constraint/FK/unique violations.
- Concurrent lost-update and deadlock retry behavior.
- Mass-delete guards and authorization.
- Soft-delete visibility.
- Audit append-only/immutability.
- RLS with unset/wrong tenant and owner role.
- Transaction rollback on failure.

### HTTP and webhook tests

- CORS allowed/denied origins and credentials.
- Security headers (CSP, HSTS, nosniff, frame policy).
- Body size/time limits.
- Webhook valid/invalid/stale signatures, replay, duplicates, out-of-order events, retries/timeouts.
- Error responses contain no stack traces, SQL, or secrets.

### Destructive operation tests

- `DELETE`/`UPDATE` without scope is rejected by code review/tooling and has guard tests where applicable.
- App DB role cannot `DROP`/`TRUNCATE`/alter schema.
- Production migration automation refuses destructive statements without approval.
- Restore procedure is tested separately (not in unit CI).

### Tooling and CI

- SAST: CodeQL, Semgrep, or equivalent with a baseline and no unreviewed suppressions.
- DAST: OWASP ZAP baseline/authenticated scan against a disposable environment.
- Secret scanning: gitleaks/trufflehog on commits and CI.
- Dependency scanning: `npm audit`, OSV-Scanner, Dependabot/Renovate (load `dependency-supply-chain-security`).
- Fail CI on high/critical findings, new secrets, and security test failures.
- Keep test fixtures free of real credentials/PII.

## Security requirements

- **Test privilege escalation.**
- **Test IDOR/BOLA.**
- **Test tenant isolation.**
- **Test SQL injection defenses.**
- **Test session expiration and revocation.**
- **Test CSRF.**
- **Test rate limiting.**
- **Test destructive operation protections.**
- **Never claim security without evidence.**
- Never use production data or credentials in tests.
- Do not disable auth/authorization/validation/rate limits to make tests pass. If a test needs a bypass, use an explicit test-only composition root that is impossible in production.
- Security test failures block release; do not mark them flaky without root cause.

## Correct implementation patterns

**Two-tenant integration test**

```ts
const a = await createTenantWithUser("a");
const b = await createTenantWithUser("b");
const funnel = await createFunnel(a.ctx, { name: "A funnel" });

const res = await request(app)
  .get(`/v1/funnels/${funnel.id}`)
  .set("Cookie", b.cookie);

expect(res.status).toBe(404);
expect(res.body).not.toHaveProperty("name");
```

**Webhook replay test**

```ts
const body = JSON.stringify({ id: "evt_1", type: "payment.succeeded" });
const ts = Math.floor(Date.now() / 1000);
const sig = sign(body, ts, secret);
await send(body, ts, sig).expect(200);
await send(body, ts, sig).expect(200); // duplicate acknowledged
expect(await countBusinessEffects("evt_1")).toBe(1);
```

## Anti-patterns and forbidden practices

- Testing only the happy path.
- Mocking authorization so the test cannot catch a missing check.
- Running security tests only locally, not in CI.
- Shared tenants/users across tests that mask isolation bugs.
- Using an in-memory DB for SQL/RLS/transaction semantics.
- Asserting a `403` without proving no data leaked.
- Suppressing SAST/DAST findings without a documented false-positive review.
- Calling a scan "passed" when it was not run or was unauthenticated.
- Testing with production tokens or PII.
- Weakening middleware to make a test green.

## Step-by-step workflow

### Phase 1 — Inspection
Map controls, entrypoints, existing tests, CI pipelines, test infrastructure, and known findings. Identify which security claims currently lack evidence.

### Phase 2 — Threat analysis
Build an abuse-case list per entrypoint (STRIDE or OWASP API Top 10). Prioritize authz, tenancy, injection, session, and destructive operations.

### Phase 3 — Design
Choose test layers, fixtures, and isolation. Define the authorization matrix and expected statuses. Decide which scans run where.

### Phase 4 — Implementation
Write failing tests for the vulnerability/negative case, then the control. Add regression tests. Keep fixtures minimal and deterministic.

### Phase 5 — Testing
Run locally against disposable infrastructure, then in CI. Include concurrency/failure cases and verify no leakage in bodies/headers/logs.

### Phase 6 — Audit
Review coverage against the threat list, check suppressions, run SAST/DAST/secret/dependency scans, and verify evidence is attached to the change.

### Phase 7 — Delivery
Report commands, environments, results, and residual gaps. Link findings to tests. Never state "secure" without naming what was verified.

## Validation checklist

- [ ] Authorization matrix covers role × action × ownership × tenant.
- [ ] IDOR/BOLA tests use real IDs from another tenant/user.
- [ ] Session expiry, fixation, logout, and refresh replay are tested.
- [ ] CSRF and cookie flags are asserted.
- [ ] Injection/SSRF/upload/traversal payload tests exist.
- [ ] Rate limiting is tested across instances.
- [ ] Webhook signatures/replay/idempotency are tested.
- [ ] Destructive operations and DB privileges are tested.
- [ ] Security tests run in CI and block release.
- [ ] No production data/credentials are used.

## Testing requirements

- Security regression test for every fixed vulnerability.
- Integration tests against real Postgres/Redis where semantics matter.
- Header/CORS/CSRF assertions.
- Failure-mode tests (DB/Redis/provider outage).
- SAST/DAST/secret/dependency scans with reviewed results.
- Evidence: command, commit, environment, date, result.

## Common mistakes

- Assuming a `403` means nothing leaked; check response bodies and timing.
- Forgetting to test the batch/export/download path.
- Using the same tenant for "cross-tenant" tests.
- Mocking the policy layer and thereby testing the mock.
- Ignoring RLS because the app has a tenant filter.
- Treating an unauthenticated ZAP scan as full coverage.
- Leaving `test.skip` on security tests.
- Not testing role changes/revocation after caching.
- Claiming pentest-level assurance from unit tests alone.

## Acceptance criteria

- Every high-risk control has an automated negative test.
- Cross-tenant and privilege-escalation paths are proven blocked.
- Findings have regression tests and CI enforcement.
- Scans run with documented scope and no unreviewed suppressions.
- The team can show evidence for every security claim.

## References

- OWASP Web Security Testing Guide: https://owasp.org/www-project-web-security-testing-guide/
- OWASP API Security Top 10: https://owasp.org/API-Security/editions/2023/en/0x00-header/
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- OWASP ZAP: https://www.zaproxy.org/
- Testcontainers for Node.js: https://node.testcontainers.org/
- Cross-reference: all security skills, especially `authentication-session-security`, `authorization-access-control`, `saas-multitenancy-isolation`, `input-validation-injection-defense`.
