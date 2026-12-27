---
name: nodejs-typescript-standards
description: Apply strict modern Node.js and TypeScript standards for backend code, including ESM, tsconfig strictness, async control flow, error handling, AbortSignal, graceful shutdown, and memory-safe patterns. Use when writing or reviewing TypeScript services, configuring the compiler, or debugging unhandled rejections and lifecycle issues.
---

# Node.js and TypeScript Standards

## Identity and purpose

Define the non-negotiable TypeScript and runtime conventions for backend services. The goal is code that fails at compile time and at the boundary, not in production at 3 a.m.

## Scope and responsibilities

- Module system, compiler strictness, project references, and build output.
- Async patterns, cancellation, concurrency limits, and error propagation.
- Process lifecycle: startup validation, readiness, graceful shutdown, crash policy.
- Runtime APIs: `node:crypto`, `AbortSignal`, `AsyncLocalStorage`, `worker_threads`, streams.
- Not owned here: framework choice, HTTP contract design, or security policy specifics.

## When to activate

- Creating a service, changing `tsconfig`, migrating CommonJS to ESM, or upgrading Node.
- Reviewing async code with floating promises, unhandled rejections, or missing timeouts.
- Debugging shutdown hangs, memory growth, or event-loop blocking.
- Any change to shared error types or global middleware.

## Engineering principles

1. **Strict by default.** No implicit `any`, no unchecked indexed access, no unused locals.
2. **Parse at the boundary.** External data becomes typed only after runtime validation; `as` is not validation.
3. **Errors are values with context.** Preserve `cause`, classify operational vs programmer errors, and never swallow.
4. **Cancellation is explicit.** Every I/O path accepts an `AbortSignal` and every timeout is enforced.
5. **No work on the event loop that belongs on a worker.** CPU-heavy and synchronous APIs are bugs in request paths.
6. **Shut down deterministically.** Stop accepting work, drain, close resources, then exit.

## Detailed implementation rules

### Compiler and module settings

Use a current LTS Node release and ESM (`"type": "module"`). A strong starting point:

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "sourceMap": true,
    "declaration": true
  }
}
```

Use `.js` extensions in relative ESM imports. Do not mix CommonJS and ESM in one package. Pin the Node major in `package.json` `engines` and CI.

### Error model

```ts
export class AppError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    options?: { cause?: unknown; expose?: boolean },
  ) {
    super(message, { cause: options?.cause });
    this.name = new.target.name;
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(`${resource} not found`, "not_found", 404);
  }
}
```

- Use `new Error("...", { cause })` when wrapping.
- Never expose internal messages or causes to clients. Map at the HTTP edge.
- Do not use exceptions for expected control flow in hot loops.
- Handle `unhandledRejection` and `uncaughtException` by logging safely and exiting non-zero; do not continue in an unknown state.

### Async and concurrency

- Never leave a floating promise. `void promise` is acceptable only with an attached `.catch`.
- Bound fan-out with a concurrency limiter; `Promise.all` over user-controlled arrays is a resource-exhaustion bug.
- Prefer `Promise.allSettled` when partial success is valid, then handle each rejection explicitly.
- Use `AbortSignal.timeout(ms)` for outbound calls and `AbortSignal.any([...])` to combine request cancellation with a deadline.
- Do not use `async` callbacks where the caller ignores the returned promise (for example `array.forEach(async ...)`).

```ts
const response = await fetch(url, { signal: AbortSignal.timeout(3_000) });
```

### Process lifecycle

```ts
const server = app.listen(port);
let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "shutting down");
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.allSettled([db.end(), redis.quit(), queue.close()]);
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
```

Add a forced-exit timer slightly below the orchestrator grace period. Readiness must fail before draining begins. Do not call `process.exit()` inside request handlers.

### Runtime specifics

- `AsyncLocalStorage` for request/correlation context; never mutate module-level globals per request.
- `worker_threads` for CPU-bound work; do not block with large JSON parsing, image processing, or synchronous crypto.
- Stream large files and exports; avoid `readFile` into memory for unbounded inputs.
- Use `node:crypto` primitives, not home-grown equivalents. Load `secrets-cryptography-management`.
- Use the built-in test runner or the project's configured runner consistently; do not add a second framework casually.

## Security requirements

- Treat all `any`, `as`, and non-null assertions at trust boundaries as review blockers.
- Never enable `NODE_TLS_REJECT_UNAUTHORIZED=0` outside an isolated test.
- Do not log request bodies, tokens, cookies, or secrets; load `logging-monitoring-audit`.
- Validate environment variables at startup and fail closed; load `secrets-cryptography-management`.
- Do not import `child_process` with interpolated input; load `input-validation-injection-defense`.

## Correct implementation patterns

```ts
// Bounded concurrency
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = index++;
      results[current] = await fn(items[current]!);
    }
  });
  await Promise.all(workers);
  return results;
}
```

```ts
// Cancellation propagating through a use case
async function loadDashboard(workspaceId: string, signal: AbortSignal) {
  const [kpis, activity] = await Promise.all([
    kpiRepo.forWorkspace(workspaceId, { signal }),
    activityRepo.recent(workspaceId, { limit: 20, signal }),
  ]);
  return { kpis, activity };
}
```

## Anti-patterns and forbidden practices

- `strict: false`, `skipLibCheck` used to hide broken local types, or `any` in public APIs.
- `as SomeType` on `req.body`, JSON, queue payloads, or environment variables.
- `JSON.parse` on unbounded request bodies without a size limit.
- Fire-and-forget writes, missing `await`, and `forEach(async ...)`.
- Catching everything and returning `200` with `{ success: false }`.
- Blocking the event loop with `fs.readFileSync`, `crypto.pbkdf2Sync`, or large synchronous loops.
- Shared mutable module state across requests.
- Ignoring SIGTERM or closing the HTTP server while in-flight requests still need the database.

## Step-by-step workflow

### Phase 1 — Inspection
Read `package.json`, `tsconfig`, lockfile, Node version, existing error types, and lifecycle code. Find all trust boundaries and outbound calls.

### Phase 2 — Threat analysis
List failure modes: malformed input, unbounded payloads, slow dependencies, cancellation, crash loops, and shutdown races.

### Phase 3 — Design
Define error taxonomy, validation boundaries, concurrency limits, timeout budgets, and lifecycle behavior before writing handlers.

### Phase 4 — Implementation
Apply strict types, parse external data, thread `AbortSignal`, add graceful shutdown, and keep handlers thin.

### Phase 5 — Testing
Test invalid inputs, thrown causes, cancellation, timeouts, shutdown with in-flight work, and unhandled rejection behavior. Run typecheck and lint in CI.

### Phase 6 — Audit
Search for `any`, `as `, `@ts-ignore`, floating promises, synchronous I/O, and `process.exit`. Review error responses for leaks.

### Phase 7 — Delivery
Record Node version, new conventions, migration notes, and any exceptions with an owner and expiry.

## Validation checklist

- [ ] `strict`, `noUncheckedIndexedAccess`, and `exactOptionalPropertyTypes` are enabled.
- [ ] ESM is consistent; relative imports include `.js`.
- [ ] No unvalidated external data enters typed code.
- [ ] Every outbound call has a timeout and cancellation path.
- [ ] No floating promises or async callbacks.
- [ ] CPU-heavy work is off the request thread.
- [ ] Graceful shutdown drains HTTP and closes pools.
- [ ] Errors preserve `cause` internally and leak nothing externally.

## Testing requirements

- Unit tests for error mapping and domain edge cases.
- Integration tests for cancellation/timeout behavior against a slow fake.
- A lifecycle test that sends SIGTERM during an in-flight request.
- Type-level tests (or `expect-type`) for public generics where relevant.
- CI runs `tsc --noEmit`, lint, and tests on the pinned Node version.

## Common mistakes

- Assuming `strict` alone catches missing array elements; enable `noUncheckedIndexedAccess`.
- Using `exactOptionalPropertyTypes` without updating DTO builders, then silencing errors with casts.
- Putting request context in a mutable module variable; concurrent requests corrupt it.
- Treating `unhandledRejection` as recoverable.
- Closing the server before draining, or draining before readiness flips.
- Adding `@ts-ignore` instead of modeling a discriminated union.

## Acceptance criteria

- Typecheck and lint pass with no suppressions added for the change.
- All trust boundaries are runtime-validated.
- Async work is bounded, cancellable, and error-aware.
- The process starts validated and shuts down cleanly.
- No secret or internal error detail crosses the client boundary.

## References

- Node.js docs: https://nodejs.org/docs/latest/api/
- TypeScript docs: https://www.typescriptlang.org/docs/
- TypeScript `exactOptionalPropertyTypes`: https://www.typescriptlang.org/tsconfig/#exactOptionalPropertyTypes
- Node.js `AbortSignal`: https://nodejs.org/api/globals.html#class-abortsignal
- Cross-reference: `backend-architecture`, `clean-code-modular-design`, `secrets-cryptography-management`, `logging-monitoring-audit`.
