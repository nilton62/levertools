---
name: postgresql-database-security
description: Use when hardening PostgreSQL roles, privileges, authentication, TLS, pg_hba.conf, SECURITY DEFINER functions, search_path, SQL injection defenses, auditing, or sensitive-data protection. Pairs with postgresql-multitenancy-architecture and postgresql-backup-disaster-recovery.
---

# PostgreSQL Database Security

## Mission

Reduce the blast radius of compromised applications and credentials. The database must enforce least privilege, protect privileged functions, resist injection, and leave an audit trail without exposing secrets.

## Use this skill when

- Designing database roles and permissions.
- Reviewing `pg_hba.conf`, TLS, network exposure, or authentication.
- Writing or reviewing `SECURITY DEFINER` functions.
- Auditing SQL construction for injection risk.
- Adding audit logging or sensitive-data controls.
- Preparing a production security review.

For tenant isolation policy design, use `postgresql-multitenancy-architecture`; this skill covers the role and privilege model around it.

## Required inputs

- Application, migration, reporting, and administrative workloads.
- Data classification and regulatory requirements.
- Network topology, TLS termination, and connection path.
- Current roles, ownership, grants, and default privileges.
- Target PostgreSQL version from `SHOW server_version_num`.

## Workflow

1. **Classify workloads and data.** Separate read/write app, read-only reporting, migrations, break-glass admin, and backup jobs.
2. **Design roles.** Create dedicated roles with the minimum privileges for each workload.
3. **Lock down authentication and network.** Require TLS where appropriate, restrict `pg_hba.conf`, and do not expose PostgreSQL publicly.
4. **Review privileges.** Revoke public schema creation and unnecessary table/function access.
5. **Secure privileged functions.** Review every `SECURITY DEFINER` function for ownership and `search_path`.
6. **Harden SQL construction.** Use parameterized queries; allowlist identifiers that cannot be parameterized.
7. **Add auditing.** Log security-relevant events without logging secrets or sensitive payloads.
8. **Protect backups and secrets.** Encrypt backups, restrict access, and keep credentials out of code and frontends.
9. **Test as the real role.** Verify denials, RLS, and function behavior with the application role.

## Role model

A practical starting point:

| Role | Purpose | Privileges |
| --- | --- | --- |
| `app_rw` | Application reads/writes | `CONNECT`, `USAGE` on app schema, `SELECT/INSERT/UPDATE/DELETE` on required tables, sequence usage |
| `app_ro` | Reporting/read-only | `CONNECT`, `USAGE`, `SELECT` on approved views/tables |
| `migrator` | Schema changes | DDL on owned schemas, no runtime application access |
| `backup` | Backup jobs | `CONNECT`, replication or backup privileges as required |
| `admin` | Break-glass | Superuser or elevated role, tightly controlled and audited |

Rules:

- Never use a superuser for normal application connections.
- Do not let the application own its tables if ownership grants implicit DDL or bypasses RLS. Use a separate owner/migrator role.
- Avoid `GRANT ALL`; grant only the operations required.
- Revoke `CREATE` on `public` from `PUBLIC` and application roles.
- Review default privileges so future tables do not silently grant access.
- Grant `USAGE` on schemas and sequences explicitly; table privileges alone are not enough.
- `TRUNCATE` is a separate privilege; do not grant it to runtime roles.
- Use role inheritance deliberately: `INHERIT` is convenient for additive privileges; `NOINHERIT` plus explicit `SET ROLE` enforces separation of duties. Verify application/driver support.
- Review schema-level `CREATE`, `USAGE`, and default privileges together; table grants alone do not grant schema access.

## Authentication and network

- Prefer `scram-sha-256` for password authentication; avoid `trust` and legacy `md5` where possible.
- Require TLS for remote connections. Use `sslmode=verify-full` with a trusted CA when the client supports it; do not rely on encryption without identity verification.
- Restrict `listen_addresses` and firewall access to known application/administration networks.
- Use `pg_hba.conf` rules ordered from specific to general; avoid broad `0.0.0.0/0` rules.
- Keep administrative access on a separate network/VPN and require strong authentication.
- Rotate credentials and store them in a secrets manager, not in source control or frontend code.
- Do not expose PostgreSQL ports publicly unless explicitly required and protected by network controls.

## Privileges and default privileges

```sql
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON DATABASE app FROM PUBLIC;

GRANT CONNECT ON DATABASE app TO app_rw;
GRANT USAGE ON SCHEMA app TO app_rw;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA app TO app_rw;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA app TO app_rw;

ALTER DEFAULT PRIVILEGES FOR ROLE migrator IN SCHEMA app
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_rw;
```

- Default privileges apply per granting role and schema; verify the role that creates objects.
- Column-level grants can narrow access, but they complicate maintenance; use views for stable read models.
- Revoke privileges from `PUBLIC` explicitly on sensitive objects.
- Audit grants after migrations and role changes.

## SECURITY DEFINER functions

A `SECURITY DEFINER` function runs with the owner's privileges. Treat it as a privileged API.

```sql
CREATE FUNCTION app.get_tenant_summary(p_tenant uuid)
RETURNS TABLE (total bigint)
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, app
AS $$
  SELECT count(*) FROM app.orders WHERE tenant_id = p_tenant;
$$;

REVOKE ALL ON FUNCTION app.get_tenant_summary(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.get_tenant_summary(uuid) TO app_ro;
```

Rules:

- Set a safe `search_path` explicitly; prefer `pg_catalog` plus the owned schema, or set it to empty and schema-qualify every object.
- Do not let user-controlled `search_path` influence object resolution.
- Revoke `EXECUTE` from `PUBLIC` unless the function is intentionally public.
- Validate inputs inside the function; do not assume the caller checked them.
- Avoid dynamic SQL in privileged functions; if unavoidable, use `format('%I', ...)` for identifiers and parameterized values.
- Keep the owner role minimal; a `SECURITY DEFINER` function should not be owned by a superuser unless absolutely necessary.
- Review RLS implications: the function may bypass policies depending on owner and `FORCE ROW LEVEL SECURITY`.

## SQL injection defense

- Use parameterized queries or prepared statements for values. Never concatenate user input into SQL.
- Parameterization does not protect identifiers (table, column, sort direction). Use an allowlist and `format('%I', ...)`/`format('%L', ...)` carefully.
- Do not build `ORDER BY` from raw input; map to a fixed allowlist.
- Avoid dynamic SQL in application code when a static query works.
- Validate types and ranges at the boundary; the database should still enforce constraints.
- Do not return raw database errors to clients; log details server-side with a request ID.
- Review ORM "raw" escape hatches and query builders that accept SQL fragments.

## Auditing and sensitive data

- Use `pgaudit` or trigger-based audit tables for security-relevant events; test the overhead.
- Audit logins, role changes, privilege changes, schema changes, and access to sensitive records where required.
- Make audit tables append-only for the application role; grant only `INSERT`/`SELECT` as appropriate.
- Do not log passwords, tokens, full card numbers, or unnecessary personal data.
- Hash or tokenize sensitive identifiers when full values are not needed.
- Encrypt data at rest through storage/disk encryption and encrypt backups; use application-level encryption for especially sensitive fields.
- Protect encryption keys outside the database and rotate them with a documented plan.
- Apply retention and deletion rules to audit and personal data.

## Deliverables

- Role and privilege matrix.
- Authentication/TLS/network configuration review.
- `SECURITY DEFINER` function inventory and fixes.
- SQL injection review.
- Audit and sensitive-data plan.
- Verification evidence as the real application role.

## Validation gates

- [ ] The application does not use a superuser or `BYPASSRLS` role.
- [ ] Migration, application, reporting, and admin roles are separate.
- [ ] Privileges are minimal and default privileges are reviewed.
- [ ] `PUBLIC` cannot create objects in application schemas.
- [ ] Remote connections use TLS and restricted `pg_hba.conf` rules.
- [ ] Every `SECURITY DEFINER` function has a safe `search_path` and restricted execute grant.
- [ ] SQL values are parameterized; identifiers are allowlisted.
- [ ] Audit logging exists for required events and excludes secrets.
- [ ] Backups and secrets are encrypted and access-controlled.
- [ ] Denials and RLS are tested as the actual application role.

## Anti-patterns

- Using the database superuser in the application.
- `GRANT ALL ON ALL TABLES` to runtime roles.
- `SECURITY DEFINER` with the default `search_path`.
- Concatenating user input into SQL.
- Trusting a client-supplied role or tenant identifier.
- Logging full request bodies containing credentials.
- Publicly exposed PostgreSQL with password-only auth.
- Assuming RLS applies to the table owner.
- Leaving `EXECUTE` on privileged functions to `PUBLIC`.

## Cross-references

- `postgresql-multitenancy-architecture` for tenant isolation and RLS policies.
- `postgresql-migrations-schema-evolution` for safe privilege changes.
- `postgresql-backup-disaster-recovery` for backup encryption and access.
- `postgresql-testing-schema-validation` for role-based security tests.
- `postgresql-monitoring-capacity-planning` for audit and security monitoring.

## References

- Client authentication: https://www.postgresql.org/docs/current/client-authentication.html
- Roles and privileges: https://www.postgresql.org/docs/current/user-manag.html
- GRANT: https://www.postgresql.org/docs/current/sql-grant.html
- CREATE FUNCTION: https://www.postgresql.org/docs/current/sql-createfunction.html
- Row security: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- OWASP SQL injection prevention: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
