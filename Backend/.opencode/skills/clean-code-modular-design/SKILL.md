---
name: clean-code-modular-design
description: Refactor and review backend code for SOLID design, low coupling, high cohesion, clear module APIs, and elimination of duplication. Use when code is hard to test or change, when modules leak internals, or when deciding between abstraction and duplication.
---

# Clean Code and Modular Design

## Identity and purpose

Keep backend code understandable and changeable without over-engineering. Apply SOLID where it reduces real coupling, not as a ceremony. The test is simple: can a new engineer change one behavior without editing five unrelated files?

## Scope and responsibilities

- Naming, function and module size, cohesion, and public APIs.
- SOLID application, dependency inversion, and interface segregation.
- Refactoring strategy, duplication removal, and complexity control.
- Error and result modeling at module boundaries.
- Not owned here: architecture topology (`backend-architecture`), compiler settings (`nodejs-typescript-standards`), or API contracts (`api-design-standards`).

## When to activate

- A file or function has grown beyond a comfortable review size.
- The same rule appears in multiple handlers, jobs, or adapters.
- Tests require extensive mocking or reach into private internals.
- A change to one module forces edits across unrelated modules.
- Reviewing a PR for naming, duplication, or speculative abstraction.

## Engineering principles

1. **Names carry domain meaning.** `cancelSubscription` beats `processData`; booleans read as predicates.
2. **One reason to change per module.** Group by business capability, not by technical artifact.
3. **Depend on behavior, not implementations.** Define the smallest port the caller needs.
4. **High cohesion inside, low coupling outside.** A module hides its schema, ORM models, and vendor types.
5. **Duplication is cheaper than the wrong abstraction.** Extract after the third real occurrence and only when the variations are understood.
6. **Make illegal states unrepresentable.** Use discriminated unions and validated value objects.
7. **Delete dead code.** Version control is the archive.

## Detailed implementation rules

### Functions and modules

- Keep functions doing one thing at one level of abstraction. A handler parses, calls a use case, and maps a response; it does not also compute pricing.
- Prefer pure functions for business rules. Pass time, IDs, and randomness as dependencies.
- Use early returns to reduce nesting; avoid `else` after `return`.
- A module's `index.ts` is its contract. Do not export internal adapters "just in case."
- Limit parameters; introduce an input object when a call has more than three related values.
- Avoid boolean parameters that silently change behavior; use named options or separate functions.

### SOLID in practice

- **SRP:** split by axis of change (pricing rules vs persistence), not by line count.
- **OCP:** add a new payment provider by adding an adapter, not by editing a growing `switch` in the use case.
- **LSP:** adapters must honor the port's documented semantics, including error and idempotency behavior.
- **ISP:** do not force a read-only consumer to depend on a 20-method repository.
- **DIP:** application code imports the port, never the ORM client.

### Duplication and abstraction

- Duplicate validation of the same invariant is acceptable if the rule must hold in multiple trust boundaries; centralize it in a shared domain function when semantics are identical.
- Do not build a generic "BaseService" or metadata-driven framework for three use cases.
- When extracting, name the concept, not the shape (`Money`, `TenantContext`, `PublishFunnel`).
- Keep mapping explicit at boundaries; magic auto-mappers hide breaking changes.

### Result and error modeling

Use exceptions for exceptional failures and a discriminated result for expected outcomes:

```ts
type PublishResult =
  | { ok: true; url: string }
  | { ok: false; reason: "not_found" | "no_domain" | "empty_funnel" | "already_published" };
```

Do not return `null` for multiple distinct failure causes.

## Security requirements

- Clean code must not hide authorization. Every use case that touches tenant data takes an explicit, server-derived tenant/actor context.
- Do not extract a "helper" that silently skips validation, ownership, or audit logging.
- Avoid implicit mass assignment: map allowed fields explicitly. Load `input-validation-injection-defense`.
- Do not move security checks into decorators or middleware that only cover some entrypoints; verify coverage for HTTP, jobs, and queues.

## Correct implementation patterns

**Cohesive module with a narrow public API**

```ts
// modules/funnels/application/publish-funnel.ts
export class PublishFunnel {
  constructor(
    private readonly funnels: FunnelRepository,
    private readonly domains: DomainChecker,
    private readonly clock: Clock,
  ) {}

  async execute(ctx: TenantContext, funnelId: string): Promise<PublishResult> {
    const funnel = await this.funnels.findForTenant(ctx.tenantId, funnelId);
    if (!funnel) return { ok: false, reason: "not_found" };
    if (funnel.steps.length === 0) return { ok: false, reason: "empty_funnel" };
    if (!funnel.domainId) return { ok: false, reason: "no_domain" };
    if (!(await this.domains.isActive(ctx.tenantId, funnel.domainId))) {
      return { ok: false, reason: "no_domain" };
    }
    funnel.publish(this.clock.now());
    await this.funnels.save(funnel);
    return { ok: true, url: funnel.publicUrl() };
  }
}
```

**Explicit boundary mapping**

```ts
function toFunnelResponse(funnel: Funnel): FunnelResponse {
  return {
    id: funnel.id,
    name: funnel.name,
    status: funnel.status,
    createdAt: funnel.createdAt.toISOString(),
  };
}
```

## Anti-patterns and forbidden practices

- God services, 1,000-line route files, and `utils.ts` grab bags.
- Reaching into another module's tables or internal classes.
- Abstract factories/builders for two simple implementations.
- Inheritance chains for code reuse where composition is clearer.
- Premature generic repositories that erase domain meaning.
- Hidden side effects in getters, constructors, or mappers.
- Duplicated business rules that drift between HTTP and background jobs.
- Refactoring unrelated files in the same PR as a behavior change.

## Step-by-step workflow

### Phase 1 — Inspection
Read the target module and its callers. List responsibilities, public exports, and duplicated rules. Check test pain points; they often reveal the real seam.

### Phase 2 — Threat analysis
Identify any security logic (auth, tenant filter, validation, audit) that a refactor could bypass or duplicate inconsistently.

### Phase 3 — Design
Write the target public API and dependency direction. Choose one vertical slice to refactor. Decide what to leave duplicated and why.

### Phase 4 — Implementation
Refactor in small steps with tests green after each: rename, extract function, introduce port, move module, delete dead code. Keep behavior changes separate.

### Phase 5 — Testing
Run unit and integration tests after each step. Add characterization tests before touching untested behavior. Run the dependency checker.

### Phase 6 — Audit
Look for hidden coupling, leaky exports, speculative abstractions, and security checks lost in the move. Review the diff for unrelated edits.

### Phase 7 — Delivery
Explain the new boundary, what moved, what stayed, and any follow-up. Note behavior-preserving assumptions.

## Validation checklist

- [ ] Every module has one clear reason to change.
- [ ] Public exports are intentional and minimal.
- [ ] No cross-module imports of internals or database tables.
- [ ] Names describe domain intent, not technical shape.
- [ ] Duplication is deliberate and documented when kept.
- [ ] Expected failures are modeled distinctly.
- [ ] Security and tenant checks remain at the application boundary.
- [ ] No unrelated refactors are bundled with behavior changes.

## Testing requirements

- Characterization tests for existing behavior before refactoring.
- Unit tests for extracted pure rules.
- Integration tests proving the public module API still works.
- Dependency/architecture tests for forbidden imports.
- Mutation or coverage review for critical rules, not as a vanity metric.

## Common mistakes

- Splitting files without splitting responsibilities.
- Creating an interface per class "for testability" when a fake function suffices.
- Hiding a cross-module join in a repository and calling it decoupled.
- Replacing duplication with a configuration matrix that no one can read.
- Refactoring and changing behavior in one commit, making regressions untraceable.
- Removing an authorization check because the new abstraction "handles it elsewhere" without proof.

## Acceptance criteria

- A change to one business rule touches one module and its tests.
- New code can be tested without booting the whole app.
- Public APIs are documented and free of infrastructure types.
- No security check was weakened or duplicated inconsistently.
- The diff is reviewable and scoped.

## References

- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- TypeScript docs: https://www.typescriptlang.org/docs/
- Cross-reference: `backend-architecture`, `nodejs-typescript-standards`, `api-design-standards`, `authorization-access-control`.
