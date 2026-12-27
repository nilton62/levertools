---
name: authorization-access-control
description: Enforce server-side RBAC, ABAC, ownership, and tenant-aware authorization to prevent IDOR/BOLA and privilege escalation. Use when adding protected endpoints, designing roles/permissions, reviewing object-level access, or investigating cross-tenant access.
---

# Authorization and Access Control

## Identity and purpose

Decide, on the server, whether an authenticated actor may perform a specific action on a specific resource in a specific tenant. Authentication answers "who"; authorization answers "may they, here, now, on this object."

## Scope and responsibilities

- RBAC, ABAC, ownership checks, permission naming, and policy evaluation.
- Tenant and workspace boundaries at the application layer.
- IDOR/BOLA prevention and least privilege.
- Admin/impersonation flows, privilege separation, and policy tests.
- Not owned here: login/session mechanics (`authentication-session-security`), tenant data modeling (`saas-multitenancy-isolation`), or database RLS details (`database-security-integrity`).

## When to activate

- Adding any endpoint, job, queue consumer, export, report, or admin action.
- Changing roles, permissions, ownership, sharing, or invitation flows.
- Reviewing a handler that fetches by ID, especially nested resources.
- Investigating a suspected cross-tenant or privilege-escalation issue.

## Engineering principles

1. **Deny by default.** Access is granted by an explicit rule, never by omission.
2. **Server is the only authority.** Roles, permissions, tenant IDs, and ownership from the client are untrusted input.
3. **Authorize the object, not just the route.** Route middleware proves authentication; the use case must verify the specific resource and tenant.
4. **One enforcement point per use case.** Do not scatter `if (user.role === ...)` across controllers and repositories.
5. **Least privilege.** Grant the narrowest action on the narrowest scope for the shortest time.
6. **Separation of duties.** Platform admin is not automatically a tenant member; support access is explicit and audited.
7. **Every decision is testable.** Policies are pure functions with actor, action, resource, and context.

## Detailed implementation rules

### Model actions and scopes

Name permissions `resource:action` (`funnel:read`, `funnel:publish`, `member:invite`). Store role→permission mappings server-side. Do not hardcode role names in business logic; map roles to permissions in one policy layer.

```ts
type Action = "funnel:read" | "funnel:update" | "funnel:publish" | "member:invite";

interface Actor {
  userId: string;
  tenantId: string;
  roles: Role[];
  isPlatformAdmin: boolean;
}

interface ResourceRef {
  tenantId: string;
  ownerId?: string;
}
```

### Evaluate policy centrally

```ts
export function can(actor: Actor, action: Action, resource: ResourceRef): boolean {
  if (resource.tenantId !== actor.tenantId) return false; // tenant boundary first
  const permissions = permissionsFor(actor.roles);
  if (!permissions.has(action)) return false;
  if (action === "funnel:publish" && resource.ownerId !== actor.userId) {
    return permissions.has("funnel:publish:any");
  }
  return true;
}
```

Call it in the application service after loading the resource with a tenant-scoped query:

```ts
const funnel = await funnels.findForTenant(actor.tenantId, funnelId);
if (!funnel) throw new NotFoundError("funnel");
if (!can(actor, "funnel:publish", funnel)) throw new ForbiddenError();
```

Return `404` instead of `403` when revealing existence is a risk, but be consistent and document it.

### Object-level checks (IDOR/BOLA)

- Never fetch `WHERE id = $1` and then trust the route. Use `WHERE id = $1 AND tenant_id = $2` (or RLS), then check ownership/permission.
- Nested routes do not inherit safety: `/funnels/:funnelId/steps/:stepId` must verify the step belongs to that funnel and tenant.
- Batch endpoints (`?ids=...`) must verify every ID belongs to the tenant; do not return partial data silently.
- Exports, reports, file downloads, and signed URLs need the same checks as JSON endpoints.
- Background jobs must carry an actor/tenant context derived at enqueue time and revalidate on execution where relevant.

### Roles vs attributes

- RBAC for coarse capabilities; ABAC for contextual rules (ownership, plan, time, IP allowlist, resource state).
- Do not encode complex context in role explosion (`editor_eu_paid`); evaluate attributes.
- Plan/entitlement checks are authorization too: a free workspace must not call paid features by hitting the API directly.

### Admin and support access

- Platform admins need explicit, audited break-glass access; do not grant implicit tenant membership.
- Impersonation must be time-boxed, visible, logged, and forbidden for sensitive actions unless separately authorized.
- Role changes and permission grants are security events; invalidate sessions as appropriate.

### Caching

If permissions are cached, key by actor + tenant + policy version and invalidate on role/permission change. Do not cache a decision across tenants or after a revocation without a version check.

## Security requirements

- **Never trust permissions or roles supplied by the frontend.**
- **Never authorize a resource using authentication alone.**
- **Verify ownership and tenant boundaries on every relevant operation.**
- **Apply least privilege.**
- Reject client-supplied `tenantId`, `workspaceId`, `userId`, `role`, `isAdmin`, or `ownerId` when they would influence scope.
- Authorization must cover HTTP, GraphQL resolvers, WebSockets, jobs, CLI/admin tools, and file downloads.
- Do not disable or bypass authorization to make tests pass.
- Log authorization denials for sensitive resources without logging secrets.

## Correct implementation patterns

**Tenant-scoped repository**

```ts
async findForTenant(tenantId: string, id: string): Promise<Funnel | null> {
  const row = await db.oneOrNone(
    "SELECT * FROM funnels WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL",
    [id, tenantId],
  );
  return row ? mapFunnel(row) : null;
}
```

**Policy test matrix**

| Actor | Resource | Action | Expected |
| --- | --- | --- | --- |
| member, tenant A | funnel in A, owned by other | update | deny |
| admin, tenant A | funnel in B | read | deny |
| owner, tenant A | funnel in A | publish | allow |
| platform admin | tenant B, no break-glass | read | deny |

## Anti-patterns and forbidden practices

- `if (req.user.role === "admin")` scattered across handlers.
- Trusting `req.body.tenantId` or an `X-Tenant-ID` header without verifying membership.
- Route-level role checks only, with no object-level verification.
- Fetching by ID before checking tenant, then returning data in an error message.
- Using `findUnique({ id })` in a multi-tenant schema without a tenant filter.
- Treating a valid JWT as proof of permission.
- Letting the frontend hide buttons as the security control.
- Over-broad admin roles, shared accounts, or permanent impersonation.
- Returning different responses that reveal whether another tenant's resource exists.

## Step-by-step workflow

### Phase 1 — Inspection
Inventory entrypoints (HTTP, jobs, queues, WebSockets, admin, exports) and the data each touches. Find every query by ID and every role check.

### Phase 2 — Threat analysis
Build an actor/resource/action matrix. Identify horizontal (same role, other user/tenant) and vertical (lower role, higher privilege) escalation paths. Consider batch, export, and indirect object references.

### Phase 3 — Design
Define permissions, roles, ownership rules, tenant derivation, and deny-by-default behavior. Choose `403` vs `404` per resource. Design audit events.

### Phase 4 — Implementation
Implement a central policy module, tenant-scoped repositories, use-case checks after load, and explicit mapping. Add tests with the matrix.

### Phase 5 — Testing
Test every role × action × ownership × tenant combination; IDOR on nested and batch endpoints; revoked roles; admin/impersonation; job context. Load `backend-security-testing`.

### Phase 6 — Audit
Search for unscoped `findById`, client-supplied scope, missing checks on new routes, and policy branch complexity. Attempt cross-tenant requests with two test accounts.

### Phase 7 — Delivery
Document the permission model, role changes, migration of existing data, and any residual risk. Record security events and review coverage.

## Validation checklist

- [ ] Every entrypoint has an explicit authorization decision.
- [ ] Tenant scope is derived from the session, not the request payload.
- [ ] Object ownership and parent-child relationships are verified.
- [ ] Roles map to permissions centrally; business code checks permissions.
- [ ] Batch/export/download endpoints enforce the same rules.
- [ ] Jobs and queues preserve and revalidate context.
- [ ] Denials are safe (no existence leaks) and audited.
- [ ] Admin/support access is explicit, scoped, and logged.
- [ ] Tests cover horizontal and vertical escalation.

## Testing requirements

- Automated authorization matrix per resource and action.
- Two-tenant integration tests for read, update, delete, list, export, and batch.
- IDOR tests with valid IDs from another tenant/user.
- Role-change and session-revocation tests.
- Job/queue authorization tests with forged payload scope.
- Regression test for every authorization bug fixed.

## Common mistakes

- Authorizing in the controller but calling the use case from a job without checks.
- Filtering lists by tenant but forgetting single-resource reads.
- Checking `resource.tenantId` after returning the resource in an error.
- Confusing authentication with authorization.
- Forgetting that "admin" of one tenant is not admin of another.
- Using permission caches that survive revocation.
- Allowing mass assignment of `role` or `ownerId`.
- Assuming the UI hides what the API must protect.

## Acceptance criteria

- A valid session alone never grants access to an object.
- Cross-tenant and cross-user access is denied and tested.
- Permission changes take effect according to a documented revocation policy.
- All entrypoints, including async ones, enforce the same policy.
- The permission model is documented and least-privilege by default.

## References

- OWASP Authorization Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- OWASP API Security Top 10 (BOLA/BBF): https://owasp.org/API-Security/editions/2023/en/0x00-header/
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- NIST RBAC: https://csrc.nist.gov/projects/role-based-access-control
- Cross-reference: `authentication-session-security`, `saas-multitenancy-isolation`, `database-security-integrity`, `backend-security-testing`.
