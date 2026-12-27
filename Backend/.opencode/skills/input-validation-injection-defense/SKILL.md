---
name: input-validation-injection-defense
description: Validate untrusted input with Zod or equivalent and defend against SQL/NoSQL/command injection, XSS, SSRF, prototype pollution, mass assignment, path traversal, ReDoS, and unsafe uploads. Use when parsing requests, building queries, handling files, calling URLs, or reviewing any trust boundary.
---

# Input Validation and Injection Defense

## Identity and purpose

Ensure every external input is treated as hostile until validated and safely encoded for its destination. Validation is not sanitization; parameterization is not optional.

## Scope and responsibilities

- Schema validation at HTTP, queue, webhook, CLI, and config boundaries.
- SQL/NoSQL/command/template injection defenses.
- XSS, SSRF, prototype pollution, mass assignment, path traversal, ReDoS.
- File upload validation, storage, and serving.
- Not owned here: authorization policy (`authorization-access-control`), database permissions (`database-security-integrity`), or HTTP headers/CORS (`http-security-cors-csrf`).

## When to activate

- Adding or changing any request/response DTO, query parameter, or header.
- Building SQL/NoSQL queries, dynamic sorting, or filters.
- Handling file uploads/downloads, URLs, redirects, or outbound fetches.
- Reviewing a boundary that uses `any`, `as`, spread, `eval`, or shell execution.
- Investigating injection, SSRF, XSS, or mass-assignment findings.

## Engineering principles

1. **Parse, don't validate and forget.** Convert untrusted input into a narrow typed value once, at the boundary.
2. **Allowlist over denylist.** Accept known-good shapes, values, fields, and destinations.
3. **Contextual encoding.** SQL, HTML, shell, URL, and filesystem each need different handling.
4. **Least data.** Accept only fields the operation needs; reject or strip the rest.
5. **Fail closed.** Unknown fields, content types, and schemes are errors, not guesses.
6. **Bound everything.** Size, depth, length, count, duration, and concurrency.
7. **Never build interpreters from strings.** No concatenated SQL, shell, or HTML.

## Detailed implementation rules

### Schema validation (Zod example)

```ts
const CreateFunnel = z.object({
  name: z.string().trim().min(3).max(120),
  slug: z.string().regex(/^[a-z0-9-]{3,80}$/),
  method: z.enum(["blank", "template", "ai"]),
}).strict(); // reject unknown keys where the contract is strict

const input = CreateFunnel.parse(req.body); // throws ZodError -> 422
```

- Validate `params`, `query`, `body`, `headers` that matter, and file metadata separately.
- Use `.strict()` for command/DTO objects; use `.strip()` deliberately for permissive forms. Never silently pass unknown fields into an ORM.
- Normalize Unicode where identity matters; decide on case/whitespace normalization explicitly.
- Set request body size limits (`express.json({ limit: "1mb" })` or proxy equivalent) and JSON depth limits.
- Validate webhook/queue payloads too; a trusted channel can still carry malformed or attacker-influenced data.

### SQL injection

- Always use parameterized queries or a query builder's bound parameters.
- Never interpolate table/column/sort/order values. Map them through an allowlist.

```ts
const SORTABLE = { name: "name", createdAt: "created_at" } as const;
const column = SORTABLE[input.sort];
if (!column) throw new ValidationError("invalid_sort");
const direction = input.order === "asc" ? "ASC" : "DESC";
await db.query(`SELECT * FROM funnels WHERE tenant_id = $1 ORDER BY ${column} ${direction} LIMIT $2`, [tenantId, limit]);
```

- Do not use `sql.raw`/`Prisma.raw`/`unsafe` with user input.
- Stored procedures do not automatically prevent injection; parameterize inside them too.
- Avoid dynamic `IN (...)` construction without a parameter array/`= ANY($1)`.

### NoSQL and object injection

- Never pass raw request bodies into Mongo/query operators. Validate scalars and reject keys starting with `$` or containing dots where appropriate.
- Prevent operator injection (`{ email: { $ne: null } }`) by typing fields as strings and constructing queries explicitly.
- Do not allow user-controlled field paths in updates (`$set: req.body`) or projections.

### Command and template injection

- Prefer library APIs over spawning commands.
- If spawning is unavoidable, use `execFile`/`spawn` with an argument array and `shell: false`; never interpolate into a shell string.
- Validate executable paths against an allowlist and run with least privilege.
- Do not pass user input into `eval`, `new Function`, template engines with arbitrary code, or deserialization of untrusted data.

### SSRF and outbound URLs

- Allowlist schemes (`https` only by default), hosts, ports, and redirect targets.
- Resolve DNS and reject private, loopback, link-local, multicast, and cloud metadata ranges (for example `169.254.169.254`). Re-check after redirects or disable redirects.
- Do not let users choose arbitrary webhook targets without verification; load `secure-webhooks-integrations`.
- Apply timeouts, response size limits, and egress restrictions/firewalls.
- Be aware of DNS rebinding: resolve once and connect to the validated IP where the HTTP client allows it.

### XSS

- Encode output by context; use framework auto-escaping and never `dangerouslySetInnerHTML`/`innerHTML` with untrusted data.
- Sanitize rich HTML with a maintained allowlist sanitizer; do not rely on regex.
- Set `Content-Type: application/json` for JSON and `nosniff`; do not reflect input into HTML error pages.
- Store uploaded HTML/SVG outside the app origin or force download; SVG can execute scripts.
- CSP is defense in depth; load `http-security-cors-csrf`.

### Prototype pollution and mass assignment

- Reject `__proto__`, `constructor`, and `prototype` keys in parsed JSON where merging occurs.
- Use `Object.create(null)` or `Map` for user-keyed dictionaries.
- Never spread `req.body` into a model/update. Map allowed fields explicitly.
- Do not accept `role`, `ownerId`, `tenantId`, `isAdmin`, or prices from client input.

### Path traversal and files

- Resolve paths with `path.resolve` and verify the result stays within the intended base (`path.relative` does not start with `..`).
- Never use user file names as storage paths; use a generated ID plus validated extension.
- Validate size, declared MIME, and magic bytes; do not trust `Content-Type` or extension.
- Re-encode images where feasible; scan uploads; store outside the web root or in object storage with restrictive ACLs.
- Serve downloads with `Content-Disposition: attachment` and a safe content type when appropriate.
- Do not follow symlinks in user-controlled paths; open with `O_NOFOLLOW` where supported.

### ReDoS and resource exhaustion

- Bound input length before regex; avoid nested quantifiers and catastrophic backtracking.
- Prefer linear-time validators or RE2 for untrusted patterns.
- Cap array sizes, pagination limits, query complexity, JSON depth, and decompression output (zip bombs).
- Do not allow user-supplied regex in production paths.

## Security requirements

- **Treat all external input as untrusted.**
- **Use parameterized SQL queries.**
- **Never concatenate user-controlled data into SQL.**
- **Validate dynamic column names and sorting against allowlists.**
- **Validate file contents, MIME types, and size.**
- **Reject unexpected properties where appropriate.**
- Validate before side effects, authorization decisions, and expensive work.
- Never log full invalid payloads if they may contain secrets/PII.

## Correct implementation patterns

**Validated boundary → typed use case**

```ts
app.post("/v1/funnels", async (req, res, next) => {
  try {
    const input = CreateFunnel.parse(req.body);
    const funnel = await createFunnel.execute(req.auth.tenantId, input);
    res.status(201).location(`/v1/funnels/${funnel.id}`).json(toResponse(funnel));
  } catch (error) {
    next(error);
  }
});
```

**Safe dynamic sort**

```ts
const SORT_COLUMNS = new Map([["name", "name"], ["updatedAt", "updated_at"]]);
const column = SORT_COLUMNS.get(input.sort);
if (!column) throw new ValidationError("invalid_sort");
```

## Anti-patterns and forbidden practices

- `const data = req.body as CreateUser` with no runtime validation.
- String-concatenated SQL, `WHERE name = '${name}'`, or `ORDER BY ${sort}`.
- Passing `req.body` directly to `findOne`, `update`, or `$set`.
- `child_process.exec("convert " + filename)`.
- Fetching arbitrary user URLs without SSRF controls.
- `innerHTML`, `eval`, or `new Function` with external data.
- Trusting file extension/MIME or storing uploads under the app root with executable types.
- Regex with nested quantifiers applied to unbounded input.
- Returning validation errors that echo secrets or full payloads.
- Accepting `role`, `tenantId`, or `price` from the client because "the UI doesn't send it".

## Step-by-step workflow

### Phase 1 — Inspection
List every trust boundary and data destination: HTTP, GraphQL, WebSocket, queues, webhooks, CLI, files, outbound HTTP, and templates. Find raw `any`/`as`, string-built queries, and shell calls.

### Phase 2 — Threat analysis
For each input, identify injection sinks, privilege impact, data exposure, and resource cost. Consider chained attacks (upload → XSS, SSRF → metadata credentials).

### Phase 3 — Design
Define schemas, allowlists, size/depth limits, encodings, and safe APIs. Choose parameterized queries and generated storage names. Document rejected fields.

### Phase 4 — Implementation
Validate at the edge, map to explicit DTOs, parameterize queries, encode output, and sandbox file/URL handling. Add centralized error mapping.

### Phase 5 — Testing
Test malicious payloads for each sink, boundary sizes, unknown fields, SSRF ranges, traversal, prototype pollution, upload spoofing, and ReDoS.

### Phase 6 — Audit
Search for raw SQL, `exec`, `fetch(userInput)`, `innerHTML`, spreads into updates, and regex on unbounded input. Run SAST/DAST and dependency checks where available.

### Phase 7 — Delivery
Document schemas, validation behavior, rejected inputs, and residual risks. State which sinks were tested with which payloads.

## Validation checklist

- [ ] Every external input has a runtime schema.
- [ ] Unknown properties are rejected where the contract is strict.
- [ ] All SQL uses parameters; identifiers use allowlists.
- [ ] No request body is spread into a model/update.
- [ ] Outbound URLs use scheme/host/IP allowlists and timeouts.
- [ ] Output is encoded per context; rich HTML is sanitized.
- [ ] Uploads are size/type/content validated and stored safely.
- [ ] Paths cannot escape their base directory.
- [ ] Regex and payload sizes are bounded.
- [ ] Errors do not echo sensitive input.

## Testing requirements

- Unit tests per schema: valid, missing, extra, wrong type, boundary.
- Injection tests for SQL/NoSQL/command/template sinks.
- SSRF tests with localhost, private ranges, redirects, and DNS rebinding cases.
- XSS tests for every HTML rendering surface.
- Path traversal and upload content-spoofing tests.
- ReDoS and max-size/depth tests.

## Common mistakes

- Validating only the body and ignoring query/params/headers.
- Using `.passthrough()`/`.strip()` by default, then mass-assigning.
- Believing an ORM guarantees injection safety when raw fragments are used.
- Checking a hostname string without resolving DNS or re-checking redirects.
- Sanitizing on input instead of encoding on output.
- Trusting `Content-Type` or file extension for uploads.
- Forgetting nested objects in prototype-pollution checks.
- Returning the full Zod error with internal paths and values.

## Acceptance criteria

- No external value reaches a sink without validation/parameterization.
- Injection, SSRF, traversal, and upload payload tests fail safely.
- Only allowlisted fields influence writes, sorting, and URLs.
- Size, depth, and cost limits are enforced before expensive work.
- Errors are safe and machine-readable.

## References

- OWASP Input Validation Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html
- OWASP SQL Injection Prevention: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- OWASP SSRF Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
- OWASP File Upload Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- OWASP XSS Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- Zod: https://zod.dev/
- Cross-reference: `api-design-standards`, `http-security-cors-csrf`, `database-security-integrity`, `secure-webhooks-integrations`.
