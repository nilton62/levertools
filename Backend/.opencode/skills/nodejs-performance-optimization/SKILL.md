---
name: nodejs-performance-optimization
description: Diagnose and improve Node.js backend performance, event-loop health, memory use, database queries, caching, pooling, streaming, and load behavior. Use when latency or resource use is high, before scaling infrastructure, or when reviewing N+1 queries, unbounded payloads, and connection handling.
---

# Node.js Performance Optimization

## Identity and purpose

Improve throughput and latency based on measurement, not intuition. Optimize the actual bottleneck and preserve correctness, security, and operability.

## Scope and responsibilities

- Profiling, load testing, event-loop and memory analysis.
- Database query efficiency, indexes, N+1, pooling, pagination, streaming.
- Caching strategy and invalidation, compression, and payload size.
- Concurrency, backpressure, worker threads, and resource limits.
- Not owned here: schema design (`database-security-integrity`), migration performance (`database-migrations-backups`), or architecture extraction (`backend-architecture`).

## When to activate

- p95/p99 latency or CPU/memory is high, or costs are growing.
- Adding a list/report/export/AI endpoint or a large data path.
- Reviewing N+1 queries, unbounded `findMany`, missing indexes, or caching.
- Preparing for a traffic spike or capacity planning.
- Investigating memory leaks, event-loop blocking, or connection exhaustion.

## Engineering principles

1. **Measure first.** Establish a baseline with production-like data and concurrency.
2. **Optimize the bottleneck.** CPU, I/O, locks, memory, or network—fix the constraint, not a symptom.
3. **Never block the event loop.** Synchronous I/O and CPU-heavy work belong off the request path.
4. **Bound all work.** Query limits, payload sizes, concurrency, queue depth, and timeouts.
5. **Avoid N+1 by design.** Batch/join explicitly; do not hide queries in serializers.
6. **Cache with a correctness story.** TTL, invalidation, tenant scope, stampede control.
7. **Prefer simplicity and fewer dependencies** unless measurement justifies complexity.

## Detailed implementation rules

### Measurement and profiling

- Use realistic data volume, payloads, and concurrency. A local empty database proves nothing.
- Tools: autocannon or k6 for load; `node --prof`/`--cpu-prof` and the Inspector for CPU; `clinic`/`0x` for flame graphs; heap snapshots for memory; APM/OpenTelemetry for production.
- Track p50/p95/p99, throughput, error rate, event-loop delay, CPU, RSS, GC, and DB pool saturation.
- Reproduce with a single change at a time; record before/after numbers.
- Profile production-like builds, not dev mode with source maps and verbose logging.

### Event loop and CPU

- No `fs.*Sync`, `crypto.*Sync` (password hashing, PBKDF2), `child_process.execSync`, or large synchronous JSON/CSV work in request handlers.
- Move CPU-heavy work to `worker_threads` (or a job queue) with a bounded pool.
- Break up large loops; yield if a task must run in-process.
- Avoid catastrophic regex and unbounded `JSON.parse`/`structuredClone` on untrusted data.
- Monitor event-loop delay; sustained delay means requests are queuing.

### Database access

- Add indexes for real predicates and sort orders; verify with `EXPLAIN (ANALYZE, BUFFERS)`.
- Select only required columns; avoid `SELECT *` and returning ORM graphs.
- Eliminate N+1: use joins, `IN` batches, or a per-request DataLoader; cap batch size.
- Paginate with a stable cursor; never load an unbounded list for an export or UI.
- Use a connection pool sized to the database and instance count; set acquire/statement timeouts.
- Avoid long transactions and locks during network calls.
- For large reads/exports, stream rows instead of buffering; respect backpressure.

```ts
const limit = Math.min(input.limit ?? 25, 100);
const rows = await db.query(
  "SELECT id, name, status FROM funnels WHERE tenant_id = $1 AND id > $2 ORDER BY id LIMIT $3",
  [tenantId, cursor ?? "00000000-0000-0000-0000-000000000000", limit],
);
```

### Caching

- Cache only measured hot, expensive, and tolerably stale data.
- Use cache-aside with TTL + jitter; include tenant/version in keys.
- Prevent stampede with a lock/single-flight or stale-while-revalidate where justified.
- Invalidate on writes (or use short TTLs) and test the stale window.
- Do not cache authorization decisions or personalized data without a scope/version key.
- Redis is a dependency: set timeouts, bounded retries, and a plan for outages.

### Streaming, compression, payloads

- Stream large files/responses; do not `readFile` then send.
- Enforce response and request size limits; compress text with a tuned threshold and offload to a proxy/CDN where possible.
- Use `Content-Disposition: attachment` for downloads; avoid serializing huge JSON arrays.
- Use pagination and field selection instead of sending everything.
- Keep JSON shapes lean; remove redundant fields and deep nesting from hot paths.

### Concurrency and backpressure

- Bound `Promise.all` fan-out; use a concurrency limiter.
- Apply queue depth limits and reject/queue with `429`/`503` rather than exhausting memory.
- Set timeouts on every outbound call and propagate cancellation.
- Use HTTP keep-alive/agents with bounded sockets.
- Avoid per-request `new Pool`, `new Redis`, or SDK client creation.

### Memory

- Watch RSS/heap trends under sustained load; take heap snapshots and compare retained objects.
- Common leaks: unbounded maps/caches, event listeners not removed, timers not cleared, closures retaining requests, growing queues, and global arrays.
- Avoid storing request/response bodies in memory or logs.
- Configure container memory limits above measured peak with headroom; understand Node heap flags before changing them.
- Do not tune GC blindly; fix allocation patterns first.

### Scaling

1. Optimize the query/algorithm.
2. Cache measured hot data.
3. Increase concurrency/pooling carefully.
4. Add replicas/read scaling.
5. Offload work to queues/workers.
6. Scale horizontally only after per-instance efficiency is reasonable.

## Security requirements

- Performance changes must not bypass authorization, validation, audit, or rate limits. Load `authorization-access-control`, `input-validation-injection-defense`, and `rate-limiting-abuse-protection`.
- Cache keys must include tenant scope; never serve one tenant's data to another. Load `saas-multitenancy-isolation`.
- Do not log full payloads while profiling; profiling artifacts can contain PII/secrets.
- Do not disable TLS, CSRF, or body limits to improve benchmarks.
- Bound resource use to prevent denial of service (ReDoS, huge payloads, zip bombs, unbounded queries).
- Validate that caching does not expose data after permission revocation.

## Correct implementation patterns

**Single-flight cache fill**

```ts
const pending = new Map<string, Promise<Value>>();

async function getCached(key: string, load: () => Promise<Value>, ttlMs: number) {
  const hit = await redis.get(key);
  if (hit) return JSON.parse(hit) as Value;
  let promise = pending.get(key);
  if (!promise) {
    promise = load()
      .then(async (value) => {
        await redis.set(key, JSON.stringify(value), { PX: ttlMs + Math.floor(Math.random() * 1000) });
        return value;
      })
      .finally(() => pending.delete(key));
    pending.set(key, promise);
  }
  return promise;
}
```

**Bounded async work**

```ts
await mapLimit(items, 8, (item) => processItem(item));
```

## Anti-patterns and forbidden practices

- Optimizing without a baseline or with dev-mode numbers.
- `findMany()` with no `take`, or an export that buffers every row.
- N+1 queries hidden in serializers, guards, or computed fields.
- Adding an index for every column "just in case"; write amplification and bloat.
- Caching everything with no invalidation or tenant scope.
- Creating a DB/Redis/SDK client per request.
- Unbounded `Promise.all` over user input.
- Synchronous crypto/compression/JSON in hot paths.
- Raising pool size beyond what the database can handle.
- Tuning GC/heap flags before fixing leaks.
- Using `cluster` inside a container that already scales replicas without understanding ports/lifecycle.

## Step-by-step workflow

### Phase 1 — Inspection
Establish baseline metrics and workload mix. Read hot endpoints, queries, indexes, cache usage, pool config, and deployment limits. Identify the top latency contributors.

### Phase 2 — Threat analysis
Check whether the optimization introduces cache leakage, unbounded memory, weakened limits, or bypassed authorization/audit. Consider abuse via expensive queries.

### Phase 3 — Design
Choose the smallest effective change: index, query rewrite, batching, streaming, cache, worker, or capacity. Define success metrics and rollback.

### Phase 4 — Implementation
Apply one change at a time. Keep tenant scope, validation, and limits intact. Add instrumentation for the affected path.

### Phase 5 — Testing
Run correctness tests and a load test with realistic data; compare p95/p99, throughput, CPU, memory, and DB load. Test cache invalidation, concurrency, and failure modes.

### Phase 6 — Audit
Check for N+1, unbounded queries, leaks, cache correctness, and hidden costs. Re-measure after deployment; watch for regressions elsewhere.

### Phase 7 — Delivery
Report before/after numbers, workload assumptions, trade-offs, and remaining bottlenecks. Document capacity limits and follow-ups.

## Validation checklist

- [ ] A baseline and target metric exist.
- [ ] No synchronous/CPU-heavy work blocks the event loop.
- [ ] Queries are indexed, bounded, and paginated.
- [ ] No N+1 on hot paths.
- [ ] Pools and concurrency are bounded and timeouts are set.
- [ ] Caching has tenant scope, TTL, invalidation, and stampede control.
- [ ] Large responses stream with backpressure.
- [ ] Memory is stable under sustained load.
- [ ] Security controls remain intact.

## Testing requirements

- Load test with production-like data and concurrency.
- Query-plan tests for critical queries.
- N+1 regression test (query count per request) where tooling allows.
- Cache hit/miss/invalidation/tenant-isolation tests.
- Memory soak test and heap snapshot review for leaks.
- Failure tests for slow DB/Redis and pool exhaustion.

## Common mistakes

- Comparing against an empty database.
- Confusing CPU time with wall-clock latency.
- Adding a cache before fixing a missing index.
- Caching per-user data under a global key.
- Pool size set to a large number, causing DB contention.
- Forgetting to `await` a write and calling it "fast".
- Streaming without handling backpressure or client disconnects.
- Keeping profiling artifacts with secrets/PII in the repo.

## Acceptance criteria

- Measured improvement on the identified bottleneck with no correctness/security regression.
- Resource use stays bounded under peak and failure conditions.
- Cache behavior is correct across tenants and invalidation.
- The workload's limits and capacity are documented.
- Remaining bottlenecks are explicit, not hidden.

## References

- Node.js diagnostics: https://nodejs.org/en/learn/diagnostics
- Node.js event loop: https://nodejs.org/en/learn/asynchronous-work/event-loop-timings-and-limiting-concurrency
- PostgreSQL EXPLAIN: https://www.postgresql.org/docs/current/using-explain.html
- Redis docs: https://redis.io/docs/latest/
- OpenTelemetry JS: https://opentelemetry.io/docs/languages/js/
- Cross-reference: `database-security-integrity`, `saas-multitenancy-isolation`, `logging-monitoring-audit`, `rate-limiting-abuse-protection`.
