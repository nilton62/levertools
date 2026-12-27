---
name: rate-limiting-abuse-protection
description: Design distributed rate limits, quotas, login throttling, and abuse defenses using Redis or equivalent shared state. Use when protecting auth, expensive endpoints, public APIs, background jobs, or multi-instance deployments from brute force and resource exhaustion.
---

# Rate Limiting and Abuse Protection

## Identity and purpose

Bound how much work a caller can cause, consistently across instances. Rate limiting protects availability and credential security; it is not a substitute for authorization or input validation.

## Scope and responsibilities

- Distributed counters and algorithms: fixed/sliding window, token bucket, leaky bucket/GCRA.
- Key design (IP, user, tenant, API key, route), quotas, and tiering.
- Login/OTP/reset throttling, account protection, and progressive delays.
- `429` semantics, `Retry-After`, rate-limit headers, and client behavior.
- Edge/DDoS layers vs application limits.
- Not owned here: authentication design (`authentication-session-security`) or WAF/CDN vendor configuration.

## When to activate

- Adding login, registration, password reset, OTP, or invitation endpoints.
- Adding expensive search/export/AI/report endpoints or public APIs.
- Running more than one app instance or behind a load balancer.
- Investigating brute force, credential stuffing, scraping, or resource exhaustion.
- Introducing per-tenant plans/quotas.

## Engineering principles

1. **Shared state.** In-memory counters are per-process and bypassable by horizontal scaling or restarts. Use Redis or the platform limiter.
2. **Key by the threat.** IP for anonymous abuse, account for credential attacks, tenant/API key for quotas, route for expensive work.
3. **Separate policies.** Login is not the same as a read endpoint; exports need concurrency limits, not just request counts.
4. **Fail deliberately.** Decide whether an outage of the limiter fails open or closed per endpoint, and document it.
5. **Cheap rejection.** Reject before parsing large bodies, querying the database, or calling paid APIs.
6. **Observability.** Emit limited/allowed/rejected metrics and alert on spikes; never log credentials.
7. **Defense in depth.** Edge DDoS protection, WAF, app limits, queue backpressure, and timeouts complement each other.

## Detailed implementation rules

### Distributed limiter

Use a Redis-backed store with atomic operations, for example `rate-limiter-flexible` with `RateLimiterRedis`, or an equivalent Lua/GCRA implementation. Do not read-modify-write with separate `GET`/`SET` calls; concurrent requests will over-admit.

```ts
import { RateLimiterRedis } from "rate-limiter-flexible";

const loginLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "rl:login",
  points: 5,
  duration: 60,
  blockDuration: 300,
});

async function enforceLogin(ip: string, email: string) {
  await Promise.all([
    loginLimiter.consume(`ip:${ip}`),
    loginLimiter.consume(`account:${hash(email)}`),
  ]);
}
```

- Set a timeout on Redis calls; do not hang requests when the limiter is unavailable.
- Use a dedicated Redis logical DB or key prefix; never collide with cache/session keys.
- Version keys so a policy change can take effect predictably.
- Prefer sliding window/GCRA for smooth behavior; fixed windows allow bursts at boundaries.

### Key design

- IPv4: exact address. IPv6: normalize to a `/64` prefix to prevent trivial rotation.
- Account keys: hash normalized email/user ID; avoid raw PII in Redis keys.
- Authenticated API: API key ID or user ID, plus tenant for quotas.
- Include route/operation in the key namespace; a global bucket can let one endpoint starve others.
- Do not trust `X-Forwarded-For` unless proxy trust is configured. Load `http-security-cors-csrf`.

### Endpoint policies

| Endpoint | Suggested controls |
| --- | --- |
| Login | 5–10/min per IP and per account, progressive block, generic errors |
| Register | per IP + domain/email pattern, CAPTCHA/verification after threshold |
| Password reset / OTP | per account and IP, short windows, single-use tokens |
| Token refresh | per session/device; replay revokes family |
| Search | per user/tenant, cost-aware; cap query complexity |
| Export/report/AI | concurrency limit + daily quota + queue, not just RPM |
| Public API | per API key/tenant plan, documented quotas |
| Webhooks (inbound) | per source/IP + signature; do not drop legitimate retries silently |

- Apply limits before authentication work where possible, then again per identity after auth.
- Combine request rate with concurrency/semaphore limits for expensive operations.
- Use a queue with bounded size and backpressure; 503/429 is better than memory exhaustion.

### Responses and headers

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 30
RateLimit-Limit: 60
RateLimit-Remaining: 0
RateLimit-Reset: 30
```

- Return a stable JSON/problem error code (`rate_limited`) and a safe message.
- Do not reveal whether an account exists via different limits or messages.
- Make limits configurable per environment; never hardcode production values in code.
- Document quotas publicly for partner APIs.

### Distributed deployments and failure

- Ensure all instances share the limiter; sticky sessions are not a fix.
- On Redis failure, fail closed for login/OTP/payments; fail open with strict timeouts for low-risk reads only if explicitly accepted.
- Add circuit breakers and local fallback buckets for Redis outages, but understand they are approximate.
- Monitor rejection rate, Redis latency, key cardinality, and memory growth.

### Account protection

- Prefer temporary throttling/progressive delays over permanent lockout, which enables denial of service.
- Notify users of suspicious login attempts without leaking tokens.
- Combine IP, account, device, and behavior signals; do not rely on IP alone behind NAT.
- Protect MFA verification and recovery-code attempts with their own strict limits.

## Security requirements

- **Support distributed deployments.**
- **Do not rely exclusively on in-memory rate limiters.**
- **Configure trusted proxy handling.**
- **Apply separate policies to sensitive endpoints.**
- **Protect against resource exhaustion and automated abuse.**
- Never log passwords, OTPs, reset tokens, or full API keys while limiting.
- Do not let rate limiting bypass authorization or validation; it is additive.
- Avoid user enumeration through differentiated throttling responses.

## Correct implementation patterns

**Middleware with identity-aware keys**

```ts
async function limit(scope: string, points: number, duration: number) {
  const limiter = new RateLimiterRedis({ storeClient: redis, keyPrefix: `rl:${scope}`, points, duration });
  return async (req, res, next) => {
    const identity = req.user ? `u:${req.user.id}` : `ip:${normalizeIp(req.ip)}`;
    try {
      const result = await limiter.consume(`${identity}:${req.route.path}`);
      res.set("RateLimit-Remaining", String(result.remainingPoints));
      next();
    } catch (rej) {
      if (rej instanceof Error) return next(rej);
      res.set("Retry-After", String(Math.ceil(rej.msBeforeNext / 1000)));
      return res.status(429).json({ code: "rate_limited", message: "Too many requests." });
    }
  };
}
```

**Concurrency guard for exports**

```ts
if (!(await slots.tryAcquire(`export:${tenantId}`, 2))) {
  throw new TooManyRequestsError("export_in_progress");
}
```

## Anti-patterns and forbidden practices

- A `Map` or in-process counter in a multi-instance deployment.
- Counting only by IP for authenticated APIs, or only by account for anonymous abuse.
- One global limiter for all routes.
- Trusting a client-supplied `X-Forwarded-For` or `X-Real-IP`.
- Permanent account lockout triggered by an attacker.
- Unlimited retries or queues that grow without bound.
- Returning `200` with an error for throttling instead of `429`.
- Different login errors for rate-limited vs unknown accounts (enumeration).
- Rate limiting after expensive work has already happened.
- Silently dropping inbound webhook retries.

## Step-by-step workflow

### Phase 1 — Inspection
Map entrypoints, instance topology, proxy/CDN, current limiter, Redis availability, quotas, and expensive operations. Check whether counters are shared.

### Phase 2 — Threat analysis
Model credential stuffing, password spraying, OTP brute force, scraping, enumeration, export abuse, queue flooding, and cost-based attacks (AI/email/SMS).

### Phase 3 — Design
Define per-endpoint policy, keys, windows, block durations, concurrency limits, failure mode, and client-visible headers. Document quotas per plan.

### Phase 4 — Implementation
Add the shared limiter, proxy trust, key normalization, early enforcement, concurrency guards, and structured metrics. Make thresholds configurable.

### Phase 5 — Testing
Test distributed behavior with two app instances, boundary/burst behavior, IPv6 rotation, proxy spoofing, Redis outage, and enumeration resistance.

### Phase 6 — Audit
Inspect key cardinality, missing endpoints, fail-open decisions, bypass paths (HTTP/2, batch, GraphQL aliases), and log leakage. Load-test to validate capacity.

### Phase 7 — Delivery
Publish limits, headers, error contract, alert thresholds, and outage behavior. State residual risks and capacity assumptions.

## Validation checklist

- [ ] Limits are enforced through shared state across instances.
- [ ] Proxy trust is configured; client IPs are not spoofable.
- [ ] Sensitive endpoints have dedicated, stricter policies.
- [ ] Expensive operations have concurrency/queue limits.
- [ ] `429` includes `Retry-After` and a stable error code.
- [ ] Login/reset responses do not enumerate users.
- [ ] Redis outage behavior is explicit and tested.
- [ ] Metrics and alerts exist for rejections and limiter latency.
- [ ] Quotas are documented for partners/plans.

## Testing requirements

- Multi-instance integration test proving shared counters.
- Boundary tests (N, N+1), burst, and window rollover.
- IPv4/IPv6 normalization and forwarded-header spoof tests.
- Redis failure simulation for fail-open/fail-closed paths.
- Login brute-force and account-throttling tests.
- Load test for expensive endpoints and queue backpressure.

## Common mistakes

- Using `express-rate-limit`'s default memory store in production.
- Forgetting IPv6 `/64` aggregation.
- Rate limiting only after body parsing and DB lookups.
- Using one bucket for login and refresh, causing false lockouts.
- Revealing account existence through different limit responses.
- Blocking an account permanently and enabling DoS.
- Forgetting internal service-to-service calls and background jobs.
- Not monitoring limiter latency or Redis memory.

## Acceptance criteria

- Abuse is bounded consistently across all instances.
- Sensitive endpoints have measurable, documented protections.
- Legitimate clients receive actionable `429` responses.
- Limiter failure behavior is deliberate, tested, and documented.
- No bypass path is left through alternate entrypoints.

## References

- OWASP Credential Stuffing Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Credential_Stuffing_Prevention_Cheat_Sheet.html
- OWASP Denial of Service Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Denial_of_Service_Cheat_Sheet.html
- IETF RateLimit headers draft: https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/
- Redis docs: https://redis.io/docs/latest/
- rate-limiter-flexible: https://github.com/animir/node-rate-limiter-flexible
- Cross-reference: `authentication-session-security`, `http-security-cors-csrf`, `nodejs-performance-optimization`, `backend-security-testing`.
