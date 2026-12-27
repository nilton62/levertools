---
name: backend-architecture
description: Design or review enterprise Node.js backend architecture, module boundaries, dependency inversion, repositories, transactions, and scaling. Use when planning a new service, restructuring a codebase, choosing between modular monolith and microservices, or evaluating coupling and service boundaries.
---

# Backend Architecture

## Identity and purpose

Own the structural decisions that keep a Node.js backend maintainable as teams and traffic grow. Favor a **modular monolith first**; extract services only for measured operational or ownership reasons. Architecture is a set of enforceable boundaries, not a folder diagram.

## Scope and responsibilities

- Module boundaries, public APIs, dependency direction, and composition root.
- Layering (HTTP/transport, application, domain, infrastructure) and ports/adapters.
- Repository and unit-of-work patterns, transaction boundaries, outbox/events.
- Build-vs-buy, monolith-vs-service, sync-vs-async decisions.
- Architecture Decision Records (ADRs), fitness functions, and migration paths.
- Not owned here: exact TypeScript syntax (`nodejs-typescript-standards`), HTTP contracts (`api-design-standards`), or security policy details (`authorization-access-control`, `http-security-cors-csrf`).

## When to activate

Load this skill when:
- Starting a backend, adding a major domain area, or splitting/merging modules.
- A change crosses several layers or introduces a new dependency, queue, cache, or service.
- Reviewing circular dependencies, god services, or controllers that talk directly to an ORM.
- Choosing between a transaction script, domain service, CQRS, event-driven flow, or microservice.

Do not load it for a local bug fix that stays inside one module.

## Engineering principles

1. **Dependency rule:** source dependencies point inward. Domain and application code must not import Express, ORM models, Redis clients, or vendor SDKs.
2. **Explicit boundaries:** each module exposes a small public surface (`index.ts` or equivalent) and keeps internals private.
3. **Composition over inheritance:** wire adapters in a composition root; do not hide construction in domain code.
4. **Transactions belong to use cases:** one application command owns one transaction boundary unless an outbox/event flow is explicitly designed.
5. **Make invariants enforceable:** put them in domain functions, database constraints, or both. Comments are not enforcement.
6. **Defer distribution:** a network boundary adds failure modes, latency, versioning, and auth. Prove the need.
7. **Observable seams:** every external dependency sits behind a port so it can be faked, timed out, and monitored.

## Detailed implementation rules

### Boundary layout

Use feature modules, not global `controllers/`, `services/`, `models/` buckets:

```text
src/
  modules/
    billing/
      domain/            # entities, value objects, invariants, domain errors
      application/       # use cases, ports, DTOs
      infrastructure/    # Postgres/Stripe/Redis adapters
      http/              # routes, schemas, mappers
      index.ts           # public module API
  platform/              # config, db, logging, http kernel
  composition/           # dependency wiring
```

A module may import another module only through its `index.ts`. Enforce with ESLint `no-restricted-imports`/`import/no-restricted-paths` or dependency-cruiser. CI must fail on cycles.

### Ports and adapters

Define ports in application terms, not vendor terms:

```ts
// application/ports.ts
export interface SubscriptionRepository {
  findByWorkspace(workspaceId: string): Promise<Subscription | null>;
  save(subscription: Subscription): Promise<void>;
}
```

Adapters implement ports; use cases receive them via constructor injection. Avoid a generic `Repository<T>` that leaks query-builder semantics.

### Transaction and event rules

- Pass a transaction-scoped repository/uow into the use case; never open a transaction inside a repository method implicitly.
- Write domain events to an outbox in the same transaction as state changes. Publish asynchronously with at-least-once delivery and idempotent consumers.
- Do not publish to a queue before commit; a rollback would emit a lie.
- Avoid distributed transactions. Use sagas/compensations only when the business flow truly spans services.

### Scaling sequence

1. Optimize queries and indexes.
2. Add caching with explicit invalidation.
3. Add read replicas for read-heavy workloads.
4. Add queues for slow side effects.
5. Extract a service only when a bounded context has independent scaling, failure, compliance, or team ownership needs. Record the decision in an ADR.

## Security requirements

- The composition root is the only place trusted infrastructure is wired; request data never selects implementations.
- Every module that exposes operations must declare who may call it and with which tenant scope. Load `authorization-access-control` and `saas-multitenancy-isolation`.
- External adapters require timeouts, bounded retries, and error translation. Load `secure-webhooks-integrations`.
- Health endpoints must not expose configuration, dependency credentials, or stack traces.
- Architectural reviews must check that security middleware cannot be bypassed by adding a new entrypoint.

## Correct implementation patterns

**Use-case with explicit dependencies**

```ts
export class CancelSubscription {
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: { workspaceId: string; subscriptionId: string }) {
    const sub = await this.subscriptions.findForWorkspace(input.workspaceId, input.subscriptionId);
    if (!sub) throw new NotFoundError("subscription");
    sub.cancel(this.clock.now());
    await this.subscriptions.save(sub);
  }
}
```

**Module public API**

```ts
// modules/billing/index.ts
export { CancelSubscription } from "./application/cancel-subscription";
export type { SubscriptionRepository } from "./application/ports";
```

Keep HTTP DTOs out of this surface unless another module genuinely needs them.

## Anti-patterns and forbidden practices

- Controller → ORM directly for non-trivial rules; controllers should parse, call a use case, and map the result.
- Circular module imports or cross-module imports of internals.
- A `utils/` or `common/` dumping ground with domain logic.
- Anemic CRUD services that add no invariant and merely forward calls.
- Generic base repositories that hide tenant filters, transactions, or authorization.
- Microservices by default, shared databases across services, or synchronous service chains without timeouts.
- Using an ORM entity as the API response or domain object.
- Domain code reading `process.env`, global singletons, or the current time directly.

## Step-by-step workflow

### Phase 1 — Inspection
Map entrypoints, modules, dependency graph, transaction usage, external integrations, deployment topology, and existing ADRs. Run the dependency checker and read the composition root.

### Phase 2 — Threat analysis
Identify trust boundaries: HTTP, queues, webhooks, admin tooling, background jobs. For each, note who authenticates, how tenant scope is derived, and what happens on partial failure.

### Phase 3 — Design
Name the bounded context and its invariants. Define ports, transaction boundaries, failure behavior, and the public module API. Compare at least two options; record the trade-off in an ADR. Prefer the simplest option that meets the next 12 months.

### Phase 4 — Implementation
Create the module skeleton, domain invariants, ports, adapters, composition wiring, and one vertical slice end-to-end. Add boundary lint rules in the same change.

### Phase 5 — Testing
Unit-test domain invariants; integration-test adapters with real infrastructure where practical; contract-test module public APIs; add an architecture test for forbidden imports.

### Phase 6 — Audit
Look for cycles, hidden globals, transaction leaks, cross-tenant paths, and over-abstraction. Verify every external call has a timeout and every async side effect has a failure path.

### Phase 7 — Delivery
Document the ADR, module map, assumptions, migration plan, and rollback. State explicitly what was not verified.

## Validation checklist

- [ ] Each module has a documented purpose and a minimal public API.
- [ ] Domain/application layers have no framework, ORM, or vendor imports.
- [ ] Dependency graph is acyclic and enforced in CI.
- [ ] Every use case has a clear transaction boundary.
- [ ] Side effects after commit are outbox/queue-based and idempotent.
- [ ] External calls have timeouts, bounded retries, and translated errors.
- [ ] Tenant and authorization context enters from the server, never from a request body.
- [ ] The scaling decision is measured and recorded, not assumed.

## Testing requirements

- Domain unit tests with no I/O.
- Use-case tests with in-memory fakes for ports.
- Adapter integration tests against the real database/broker or Testcontainers.
- Architecture tests that fail on forbidden imports and cycles.
- One end-to-end slice per critical flow, including failure and authorization cases.

## Common mistakes

- Drawing layers but letting `infrastructure` types leak into use cases.
- Treating a folder rename as a boundary; without import rules, it decays.
- Putting authorization in controllers only, so background jobs bypass it.
- Using an ORM transaction wrapper around HTTP handlers, holding locks during network calls.
- Extracting services before measuring the monolith; distributing a bad boundary makes it worse.
- Hiding a shared database behind "microservices" and calling it decoupled.

## Acceptance criteria

- A new engineer can identify module ownership and dependency direction from the repo.
- Boundary violations fail CI.
- Critical flows have explicit transaction, failure, and idempotency semantics.
- Security and tenant context are enforced at the application boundary.
- Architectural decisions are recorded with context and consequences.

## References

- Node.js official docs: https://nodejs.org/docs/latest/api/
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- OWASP API Security Top 10: https://owasp.org/API-Security/editions/2023/en/0x00-header/
- OpenCode Skills docs: https://opencode.ai/docs/skills/
- Cross-reference: `nodejs-typescript-standards`, `clean-code-modular-design`, `api-design-standards`, `authorization-access-control`, `saas-multitenancy-isolation`.
