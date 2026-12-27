---
name: api-design-standards
description: Design consistent, versioned REST APIs with correct HTTP semantics, resource naming, status codes, pagination, filtering, idempotency, and RFC 9457 error contracts. Use when adding endpoints, reviewing API consistency, designing public or partner APIs, or writing OpenAPI specifications.
---

# API Design Standards

## Identity and purpose

Define the HTTP contract so clients can predict behavior without reading the implementation. Correct semantics, stable shapes, and explicit failure modes are part of the product.

## Scope and responsibilities

- Resource modeling, URL structure, methods, status codes, and headers.
- Request/response contracts, error envelopes, pagination, filtering, sorting.
- Versioning, deprecation, idempotency, concurrency control, and rate-limit signaling.
- OpenAPI documentation and contract tests.
- Not owned here: authentication mechanics (`authentication-session-security`), authorization policy (`authorization-access-control`), or server framework internals (`backend-architecture`).

## When to activate

- Adding or changing any HTTP endpoint or response field.
- Designing a public/partner API or a breaking change.
- Standardizing error, pagination, or filtering conventions.
- Reviewing inconsistent status codes, verbs, or field naming.

## Engineering principles

1. **Resources are nouns; HTTP methods are verbs.** Use `POST /funnels/:id/publish` only for an action that is not a resource state change.
2. **Status codes are semantics.** Do not return `200` for created, missing, or failed resources.
3. **Contracts are explicit.** Validate inputs, document outputs, never rely on undocumented ORM serialization.
4. **Collections are bounded.** Every list endpoint is paginated; no unbounded `findAll`.
5. **Failures are machine-readable.** One error shape, stable codes, safe messages.
6. **Compatibility is a promise.** Additive changes are preferred; breaking changes require a new major version.
7. **Idempotency is designed, not hoped for.** Retries must not duplicate creates or payments.

## Detailed implementation rules

### URLs and methods

- Plural lowercase nouns: `/funnels`, `/funnels/{id}/steps`. Hyphenate multiword paths.
- No verbs in resource paths; use methods. Exceptions are explicit commands (`/publish`) with documented semantics.
- `GET` is safe and idempotent; `PUT` replaces; `PATCH` partially updates; `DELETE` is idempotent.
- Never accept a tenant or actor ID from the body to decide scope. Derive it from the session. Load `saas-multitenancy-isolation`.
- Use opaque string IDs in public contracts; do not expose auto-increment integers.

### Status codes

| Situation | Code |
| --- | --- |
| Read success | `200` |
| Created, with `Location` | `201` |
| Accepted async work | `202` |
| No content (delete/update no body) | `204` |
| Semantic validation error | `422` |
| Missing/invalid authentication | `401` |
| Authenticated but not allowed | `403` (or `404` to avoid resource enumeration) |
| Missing resource | `404` |
| Conflict/duplicate/version mismatch | `409` or `412` |
| Rate limited | `429` + `Retry-After` |
| Server fault | `500` (no internals) |

Use `422` when the request parses but fails semantic validation; use `400` for malformed syntax. Choose once, document it, and apply it consistently across the API.

### Error contract (RFC 9457)

Use `application/problem+json`:

```json
{
  "type": "https://api.example.com/problems/validation",
  "title": "Request validation failed",
  "status": 422,
  "detail": "One or more fields are invalid.",
  "instance": "/v1/funnels",
  "code": "validation_failed",
  "errors": [{ "field": "name", "code": "too_short", "message": "Must be at least 3 characters." }]
}
```

Do not leak stack traces, SQL, or dependency errors. Keep `detail` safe for end users; log the internal cause with a correlation ID.

### Pagination, filtering, sorting

Cursor pagination for large or changing collections:

```http
GET /v1/funnels?limit=25&after=eyJpZCI6IjEyMyJ9&status=published&sort=-updatedAt
```

```json
{
  "data": [{ "id": "f_123", "name": "Launch" }],
  "page": { "nextCursor": "eyJpZCI6IjEyNCJ9", "hasMore": true }
}
```

- Cap `limit` (for example 1–100) and default it.
- Cursor must encode the full sort key plus a tie-breaker (ID); do not use raw offsets for large tables.
- Allowlist filterable/sortable fields; never pass client strings into SQL identifiers. Load `input-validation-injection-defense`.
- Return total counts only when cheap and needed; otherwise omit them.

### Versioning and deprecation

- Version the surface (`/v1/...`) or use media-type versioning; do not mix strategies.
- Additive fields are non-breaking; removing, renaming, narrowing types, or changing semantics is breaking.
- Announce deprecation with `Deprecation` and `Sunset` headers and docs; keep the old behavior for a stated window.

### Idempotency and concurrency

- For non-idempotent creates (payments, publishes), accept `Idempotency-Key`, persist key + request hash + response in the same transaction, and replay the stored response.
- Reject reuse of a key with a different payload (`409`).
- Use `ETag`/`If-Match` for lost-update protection on mutable resources.

### Response conventions

- `camelCase` JSON, ISO 8601 UTC timestamps, explicit `null` only when meaningful.
- Money as integer minor units plus currency (`amountCents`, `currency: "EUR"`), never floats.
- Enums are stable and documented; add values carefully and tell clients to tolerate unknown values.
- Do not return the database row wholesale. Use explicit serializers/mappers.

## Security requirements

- Enforce authentication and object-level authorization on every endpoint, including nested resources. Load `authorization-access-control`.
- Do not use `403` vs `404` inconsistently in a way that leaks existence; document the choice per resource.
- Rate-limit authentication, search, export, and expensive endpoints separately. Load `rate-limiting-abuse-protection`.
- Validate `Content-Type`, body size, and all fields. Reject unexpected properties where the contract is strict.
- CORS is not authorization. Configure it separately. Load `http-security-cors-csrf`.
- Never put secrets, internal IDs, or full error causes in responses.

## Correct implementation patterns

**Created resource**

```http
POST /v1/funnels
Content-Type: application/json

{ "name": "Launch" }
```

```http
HTTP/1.1 201 Created
Location: /v1/funnels/f_123
Content-Type: application/json
```

**Partial update with concurrency**

```http
PATCH /v1/funnels/f_123
If-Match: "7"
Content-Type: application/merge-patch+json
```

Return `412 Precondition Failed` when the version does not match.

**Idempotent publish**

```ts
const cached = await idempotency.get(tenantId, key);
if (cached) {
  if (cached.requestHash !== hash(body)) throw new ConflictError("idempotency_key_reused");
  return cached.response;
}
```

Store the idempotency record and the business change in one transaction.

## Anti-patterns and forbidden practices

- `POST /getFunnels`, `GET /deleteFunnel`, or verbs in resource URLs.
- Returning `200` with `{ error: ... }`, or `500` for validation.
- Unbounded lists, offset pagination on huge tables, or `SELECT *` serialized directly.
- Snake_case and camelCase mixed across endpoints.
- Exposing database IDs, timestamps with local zones, or floating-point money.
- Breaking field renames without a version or deprecation window.
- Trusting `tenantId`, `role`, `userId`, or `isAdmin` from the request body/query.
- Returning different error shapes per endpoint or per framework default.

## Step-by-step workflow

### Phase 1 — Inspection
Read existing routes, OpenAPI, serializers, error middleware, pagination helpers, and client usage. Identify inconsistencies before adding a new pattern.

### Phase 2 — Threat analysis
For each endpoint: who can call it, which object/tenant is touched, what is enumerable, what is expensive, and what can be replayed.

### Phase 3 — Design
Model the resource and state transitions. Choose methods, status codes, request/response schemas, pagination, idempotency, and error codes. Write the OpenAPI diff first.

### Phase 4 — Implementation
Validate input, authorize, call the use case, map explicitly, set headers, and emit the standard error shape. Keep handlers thin.

### Phase 5 — Testing
Contract tests for success and each failure class; pagination boundaries; idempotency replay; concurrency conflicts; authorization per role/tenant. Validate the OpenAPI schema.

### Phase 6 — Audit
Check status-code correctness, unbounded queries, field leakage, inconsistent naming, and undocumented behavior. Compare implementation with OpenAPI.

### Phase 7 — Delivery
Publish the API change, migration notes, deprecation plan, and examples. State compatibility impact.

## Validation checklist

- [ ] URLs and methods follow resource semantics.
- [ ] Every success and failure uses the correct status code.
- [ ] All lists are paginated and bounded.
- [ ] Errors use one documented problem shape with stable codes.
- [ ] Inputs are validated and unexpected fields rejected where appropriate.
- [ ] Object/tenant authorization is enforced per endpoint.
- [ ] Non-idempotent operations support idempotency keys.
- [ ] Breaking changes are versioned/deprecated.
- [ ] OpenAPI matches the implementation.

## Testing requirements

- Contract tests per endpoint and status code.
- Authorization matrix tests (role × action × ownership × tenant).
- Pagination tests at boundaries and with concurrent inserts.
- Idempotency replay and payload-mismatch tests.
- Concurrency tests for `ETag`/`If-Match`.
- Schema validation of responses in CI.

## Common mistakes

- Using `PUT` for partial updates or `PATCH` for full replacement.
- Returning `201` without `Location`, or `204` with a body.
- Cursor pagination that lacks a stable tie-breaker, causing duplicates/skips.
- Designing errors around framework defaults instead of the product contract.
- Allowing client-controlled sort columns.
- Adding a field with a different meaning to an existing name.
- Documenting authorization in prose while the handler skips the check.

## Acceptance criteria

- A client can implement retries, pagination, and error handling from the docs alone.
- The same conventions hold across all endpoints.
- No endpoint can be used to cross a tenant or object boundary.
- API changes are compatible or explicitly versioned.
- OpenAPI and behavior are verified together.

## References

- RFC 9110 HTTP Semantics: https://www.rfc-editor.org/rfc/rfc9110
- RFC 9457 Problem Details: https://www.rfc-editor.org/rfc/rfc9457
- RFC 7396 JSON Merge Patch: https://www.rfc-editor.org/rfc/rfc7396
- OpenAPI 3.1: https://spec.openapis.org/oas/v3.1.0
- OWASP API Security Top 10: https://owasp.org/API-Security/editions/2023/en/0x00-header/
- Cross-reference: `authentication-session-security`, `authorization-access-control`, `rate-limiting-abuse-protection`, `input-validation-injection-defense`.
