---
name: secure-webhooks-integrations
description: Secure inbound and outbound webhooks, third-party integrations, OAuth connections, HMAC signatures, replay prevention, idempotency, retries, and timeouts. Use when receiving provider callbacks, sending customer webhooks, integrating Stripe/GitHub/Slack, or handling external APIs.
---

# Secure Webhooks and Integrations

## Identity and purpose

Make integrations trustworthy in both directions: verify who sent an inbound event, ensure it is fresh and processed once, and deliver outbound events reliably without leaking or duplicating state.

## Scope and responsibilities

- Inbound signature verification, raw-body handling, replay prevention, idempotency.
- Outbound signing, retries/backoff, timeouts, circuit breaking, and delivery ordering.
- OAuth connection flows, state/PKCE, token storage, scope minimization, revocation.
- External API failure handling, rate limits, and SSRF-safe destinations.
- Not owned here: internal session auth (`authentication-session-security`), general HTTP hardening (`http-security-cors-csrf`), or secret storage (`secrets-cryptography-management`).

## When to activate

- Adding a webhook receiver or sender.
- Integrating a third-party API or OAuth provider.
- Debugging duplicate events, replay, signature failures, or retry storms.
- Storing integration credentials or refresh tokens.
- Allowing user-configured webhook URLs.

## Engineering principles

1. **Verify before parsing business logic.** Use the raw request body exactly as sent.
2. **Freshness matters.** Signatures without timestamps are replayable.
3. **Exactly-once is a myth; idempotency is the requirement.** Deduplicate by event ID and make handlers idempotent.
4. **Acknowledge fast, process asynchronously.** Verify, persist, enqueue, return `2xx`; do heavy work in a worker.
5. **Bound every call.** Timeouts, retries with jitter, response size limits, and circuit breakers.
6. **Least privilege for integrations.** Request minimal scopes and store tokens encrypted.
7. **Never trust the payload shape**, even from a trusted provider.

## Detailed implementation rules

### Inbound webhooks

```ts
import { createHmac, timingSafeEqual } from "node:crypto";

function verifySignature(rawBody: Buffer, timestamp: string, signature: string, secret: string) {
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false; // 5-minute tolerance
  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody.toString("utf8")}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
```

- Capture the **raw body** before JSON parsing; re-serializing changes bytes and breaks signatures.
- Follow the provider's exact signing scheme (header names, encoding, signed payload). Do not invent one.
- Use constant-time comparison on equal-length buffers.
- Reject stale timestamps and missing/multiple signatures.
- Verify the event ID/type and schema after signature verification.
- Return `401`/`400` for invalid signatures/payloads without leaking why.
- Do not require a user session for provider callbacks, but do not disable signature checks.
- Protect the endpoint with rate limits and body-size limits. Load `rate-limiting-abuse-protection`.

### Replay and idempotency

- Store processed event IDs with a unique constraint; insert-and-process atomically or use an idempotency table.
- Key by provider + event ID (and tenant/connection where applicable).
- If a duplicate arrives, return success without repeating side effects.
- For events that are not naturally idempotent, use an outbox/queue with a dedupe key.
- Handle out-of-order delivery: compare event timestamps/versions and ignore stale updates where the domain requires it.
- Do not rely on "we probably won't get it twice."

```sql
INSERT INTO webhook_events (provider, event_id, status)
VALUES ($1, $2, 'received')
ON CONFLICT (provider, event_id) DO NOTHING
RETURNING id;
```

If no row is returned, acknowledge the duplicate and stop.

### Fast acknowledgement and processing

- Verify, persist the event, enqueue a job, and return `200`/`202` quickly (within the provider's timeout).
- If enqueueing fails, return `5xx` so the provider retries, unless the event is safely persisted for a sweeper.
- Make the worker idempotent and retryable; record attempts and failures.
- Never perform slow third-party calls in the request handler.

### Outbound webhooks

- Sign payloads with HMAC-SHA-256 over `timestamp + "." + body` (or the customer's documented scheme), include the timestamp and event ID in headers.
- Include a stable `eventId`, `eventType`, `createdAt`, and `apiVersion`.
- Store the endpoint secret encrypted; show it once; support rotation with an overlap window.
- Retry on network errors, `408`, `429`, and `5xx`; do not retry most `4xx`.
- Use exponential backoff with jitter and a bounded attempt count; respect `Retry-After`.
- Enforce connect/read timeouts and a maximum response size; log status without logging payload secrets.
- Consider ordering only when the consumer requires it; otherwise document at-least-once delivery.
- Provide a replay mechanism for customers, scoped to their tenant.

### SSRF and customer-provided URLs

- Allow only `https` by default; reject credentials in URLs, non-standard ports, and private/loopback/link-local/metadata IPs.
- Resolve DNS and validate the destination; re-check redirects or disable them.
- Use an egress proxy/firewall where possible.
- Do not follow redirects to unvalidated hosts.
- Load `input-validation-injection-defense` for the full SSRF checklist.

### OAuth and third-party connections

- Use the authorization code flow with PKCE where supported; validate `state` and bind it to the session.
- Validate the provider's `iss`/callback parameters; never trust a `redirect_uri` from the request unless allowlisted.
- Request the minimum scopes; explain why each is needed.
- Store access/refresh tokens encrypted with AEAD and tenant context as AAD; never in logs or frontend storage.
- Rotate refresh tokens according to the provider; handle revocation and re-consent.
- Verify the connected account belongs to the intended tenant/user to prevent account-linking CSRF.
- Provide disconnect/revocation and delete stored tokens.

### External API calls

- Set connect and total timeouts; use a retry policy only for safe/idempotent operations.
- Respect provider rate limits and `Retry-After`; use a queue for bursts.
- Use circuit breakers for failing providers and degrade gracefully.
- Validate and bound responses; do not trust external status codes or payloads.
- Pin/verify TLS; never disable certificate validation.
- Log provider request IDs for support, not secrets.

## Security requirements

- **Verify signatures before processing.**
- **Prevent replay attacks.**
- **Implement idempotency.**
- **Never trust external payloads without validation.**
- **Apply timeouts and bounded retries.**
- **Avoid duplicate business operations.**
- Do not log webhook secrets, OAuth tokens, or full signed payloads containing PII.
- Do not expose a webhook receiver that mutates state without authentication/signature verification.
- Isolate tenant context; a valid provider signature does not prove which tenant the event belongs to—look up the connection/account mapping server-side.

## Correct implementation patterns

**Receiver flow**

```ts
app.post("/webhooks/provider", express.raw({ type: "application/json" }), async (req, res) => {
  const timestamp = req.get("x-webhook-timestamp");
  const signature = req.get("x-webhook-signature");
  if (!timestamp || !signature || !verifySignature(req.body, timestamp, signature, secret)) {
    return res.status(401).end();
  }
  const event = JSON.parse(req.body.toString("utf8"));
  await webhookInbox.recordOnce("provider", event.id, event);
  await queue.enqueue("provider-event", { eventId: event.id });
  return res.status(200).json({ received: true });
});
```

**Bounded retry**

```ts
const delay = Math.min(60_000, 500 * 2 ** attempt) * (0.5 + Math.random());
```

## Anti-patterns and forbidden practices

- Parsing JSON before signature verification or re-serializing the body.
- Comparing signatures with `===`.
- Ignoring timestamps, enabling replay.
- Doing the full business operation synchronously in the webhook handler.
- Retrying every error, including `400`/`401`/`404`.
- Trusting `event.type`/payload without schema validation.
- Allowing arbitrary webhook URLs without SSRF controls.
- Storing OAuth tokens in plaintext, logs, or localStorage.
- Skipping the OAuth `state` check.
- Using a provider signature as tenant authorization without mapping the account.
- Returning `200` before persisting the event, then losing it on a crash.

## Step-by-step workflow

### Phase 1 — Inspection
Read provider docs, current handlers, raw-body middleware order, signature scheme, retry behavior, queue setup, token storage, and tenant mapping. Find duplicate-prone side effects.

### Phase 2 — Threat analysis
Model forged events, replay, payload tampering, SSRF, cross-tenant event mapping, duplicate charges, retry storms, and secret leakage.

### Phase 3 — Design
Define signature/timestamp scheme, idempotency key, inbox/outbox tables, worker semantics, retry policy, timeouts, and token encryption. Document delivery guarantees.

### Phase 4 — Implementation
Implement raw-body verification, dedupe insert, enqueue, worker idempotency, bounded retries, and encrypted token storage. Add signature tests.

### Phase 5 — Testing
Test valid/invalid/stale signatures, duplicate events, out-of-order events, worker retries, timeouts, 429 handling, SSRF targets, and token revocation.

### Phase 6 — Audit
Check for pre-verification parsing, non-constant-time comparison, unbounded retries, missing idempotency, plaintext tokens, and tenant confusion. Review provider logs for leaks.

### Phase 7 — Delivery
Document endpoints, secrets/rotation, delivery guarantees, replay procedure, and failure handling. State verified tests and residual risks.

## Validation checklist

- [ ] Raw body is captured before JSON parsing.
- [ ] Signature verification uses constant-time comparison and timestamps.
- [ ] Event IDs are deduplicated with a uniqueness constraint.
- [ ] Handlers acknowledge quickly and process asynchronously.
- [ ] Outbound delivery has timeouts, bounded retries with jitter, and backoff.
- [ ] Customer URLs are SSRF-validated.
- [ ] OAuth uses state/PKCE and minimal scopes.
- [ ] Tokens are encrypted at rest and never logged.
- [ ] Provider events are mapped to tenants server-side.

## Testing requirements

- Signature success/failure/tamper/stale timestamp tests.
- Duplicate delivery and concurrent duplicate tests.
- Out-of-order/stale event tests.
- Retry/backoff/`Retry-After` tests with a fake provider.
- SSRF target matrix for outbound URLs.
- OAuth state mismatch/callback tampering tests.
- Token revocation/disconnect tests.

## Common mistakes

- Using `express.json()` before the webhook route and losing the raw body.
- Assuming the provider retries forever.
- Deduplicating in memory, which fails across instances/restarts.
- Returning `200` while the DB write is still pending.
- Logging the full event payload with PII or tokens.
- Treating a valid signature as proof of tenant ownership.
- Retrying non-idempotent operations without a key.
- Allowing redirects during outbound delivery without revalidation.
- Forgetting to rotate webhook secrets.

## Acceptance criteria

- Forged or replayed events cannot mutate state.
- Each event causes at most one business effect.
- Delivery failures are retried safely and observed.
- Tokens/secrets are encrypted, scoped, and revocable.
- Integration behavior is tested against failure and abuse scenarios.

## References

- Stripe webhook signatures: https://docs.stripe.com/webhooks/signatures
- GitHub webhook security: https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries
- OWASP Webhook Security: https://cheatsheetseries.owasp.org/cheatsheets/Webhook_Security_Cheat_Sheet.html
- OAuth 2.0 Security BCP (RFC 9700): https://www.rfc-editor.org/rfc/rfc9700
- OWASP SSRF Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
- Cross-reference: `authentication-session-security`, `input-validation-injection-defense`, `secrets-cryptography-management`, `rate-limiting-abuse-protection`.
