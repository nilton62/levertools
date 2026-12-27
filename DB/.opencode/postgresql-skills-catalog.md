# PostgreSQL Database Engineering Skills Catalog

Reference index for the 16 independent PostgreSQL skills under `.opencode/skills/`. This catalog is not a skill and is not loaded automatically. Load only the skills relevant to the task.

## Installation and discovery

- Project skills: `.opencode/skills/<skill-id>/SKILL.md`
- Global skills: `~/.config/opencode/skills/<skill-id>/SKILL.md`
- OpenCode discovers project and global skills automatically. The directory name is the skill ID; the frontmatter `name` is a display label.
- Each skill is independent. Its `SKILL.md` contains activation conditions, workflow, rules, validation gates, and references. Supporting detail lives in this catalog and the checklist.

## Version policy

- PostgreSQL features change across majors. Check `SHOW server_version_num` before relying on a feature.
- Minimum versions are noted only where the distinction matters. Treat unmarked advice as applicable to supported modern PostgreSQL, not as a guarantee for every version.
- Verify extension availability and hosting-provider restrictions separately.
- Do not assume a feature is available because the documentation's "current" page describes it.

## Skill index

| ID | Category | Purpose | Primary activation | Common dependencies |
| --- | --- | --- | --- | --- |
| `postgresql-database-architecture` | A. Architecture | Schema boundaries, ownership, naming, lifecycle, ADRs | New database/domain; schema organization review | `relational-data-modeling`, `database-normalization-design` |
| `relational-data-modeling` | A. Modeling | Entities, relationships, ERDs, keys, referential actions | Requirements-to-ERD; ambiguous relationships | `database-normalization-design`, `postgresql-constraints-integrity` |
| `database-normalization-design` | A. Modeling | 1NF-BCNF, anomalies, controlled denormalization | Duplication review; denormalization decision | `relational-data-modeling`, `postgresql-indexing-strategy` |
| `postgresql-data-types-standards` | A. Modeling | Column types, precision, time, money, IDs, nullability | Table design/review; type disputes | `postgresql-jsonb-data-design`, `postgresql-constraints-integrity` |
| `postgresql-indexing-strategy` | B. Performance | Index types, composite/partial/expression/covering/FK indexes | Slow reads; index review; index cleanup | `postgresql-query-optimization`, `postgresql-monitoring-capacity-planning` |
| `postgresql-query-optimization` | B. Performance | EXPLAIN, scans, joins, CTEs, pagination, prepared statements | Slow query; plan regression; N+1 | `postgresql-indexing-strategy`, `postgresql-monitoring-capacity-planning` |
| `postgresql-scalability-partitioning` | B. Performance | Partitioning, pooling, replicas, write-scaling limits | Large tables; retention; connection saturation | `postgresql-query-optimization`, `postgresql-monitoring-capacity-planning` |
| `postgresql-jsonb-data-design` | B. Performance | JSONB modeling, validation, GIN/expression indexes | Semi-structured data; document-vs-relational decision | `postgresql-data-types-standards`, `postgresql-indexing-strategy` |
| `postgresql-constraints-integrity` | C. Integrity | PK/FK/unique/check/not-null/exclusion constraints | Business invariants; constraint review | `relational-data-modeling`, `postgresql-transactions-concurrency` |
| `postgresql-transactions-concurrency` | C. Integrity | Isolation, locks, deadlocks, retries, counters, idempotency | Race conditions; oversell; queue claims | `postgresql-constraints-integrity`, `postgresql-testing-schema-validation` |
| `postgresql-multitenancy-architecture` | C. Integrity | Tenant keys, shared schema, RLS, isolation, pooling | SaaS tenancy; cross-tenant leak review | `postgresql-database-security`, `postgresql-testing-schema-validation` |
| `postgresql-database-security` | D. Operations | Roles, privileges, auth, TLS, SECURITY DEFINER, injection, audit | Security review; role design; function hardening | `postgresql-multitenancy-architecture`, `postgresql-backup-disaster-recovery` |
| `postgresql-migrations-schema-evolution` | D. Operations | Versioned migrations, expand-contract, lock-safe DDL, backfills | Production schema change; failed migration | `postgresql-backup-disaster-recovery`, `postgresql-testing-schema-validation` |
| `postgresql-backup-disaster-recovery` | D. Operations | pg_dump/restore, physical backup, WAL/PITR, retention, drills | Backup design; restore test; incident recovery | `postgresql-migrations-schema-evolution`, `postgresql-monitoring-capacity-planning` |
| `postgresql-testing-schema-validation` | E. Quality | Integration, constraint, migration, concurrency, RLS tests | Schema test plan; CI database gate | `postgresql-constraints-integrity`, `postgresql-multitenancy-architecture` |
| `postgresql-monitoring-capacity-planning` | E. Quality | pg_stat_activity, pg_stat_statements, locks, vacuum, bloat, capacity | Monitoring; slow workload; growth planning | `postgresql-query-optimization`, `postgresql-backup-disaster-recovery` |

## Recommended loading sequences

### New database or new domain

1. `postgresql-database-architecture`
2. `relational-data-modeling`
3. `database-normalization-design`
4. `postgresql-data-types-standards`
5. `postgresql-constraints-integrity`
6. `postgresql-multitenancy-architecture` if the product is multi-tenant
7. `postgresql-database-security`
8. `postgresql-indexing-strategy` after query shapes are known
9. `postgresql-migrations-schema-evolution`
10. `postgresql-testing-schema-validation`
11. `postgresql-backup-disaster-recovery`
12. `postgresql-monitoring-capacity-planning`

Do not load all 16 for a small table addition. Start with architecture/modeling/constraints and add specialists only when their concern is present.

### Schema review before production

1. `postgresql-database-architecture`
2. `relational-data-modeling`
3. `database-normalization-design`
4. `postgresql-data-types-standards`
5. `postgresql-constraints-integrity`
6. `postgresql-indexing-strategy`
7. `postgresql-multitenancy-architecture` and `postgresql-database-security` when tenant or sensitive data exists
8. `postgresql-testing-schema-validation`
9. `postgresql-migrations-schema-evolution` for rollout safety
10. `postgresql-backup-disaster-recovery` and `postgresql-monitoring-capacity-planning` for operational readiness

Use `postgresql-database-design-checklist.md` as the review artifact.

### Slow query or performance regression

1. `postgresql-query-optimization`
2. `postgresql-indexing-strategy`
3. `postgresql-monitoring-capacity-planning`
4. `postgresql-transactions-concurrency` if locks or waits are involved
5. `postgresql-scalability-partitioning` if the table is large or retention is the issue

### Production schema change

1. `postgresql-migrations-schema-evolution`
2. `postgresql-backup-disaster-recovery`
3. `postgresql-constraints-integrity`
4. `postgresql-testing-schema-validation`
5. `postgresql-database-security` if roles/grants change
6. `postgresql-monitoring-capacity-planning` for lock/lag observation

### Multi-tenant SaaS design

1. `postgresql-multitenancy-architecture`
2. `postgresql-database-security`
3. `postgresql-constraints-integrity`
4. `postgresql-indexing-strategy`
5. `postgresql-testing-schema-validation`
6. `postgresql-monitoring-capacity-planning`

### Backup, restore, or disaster recovery

1. `postgresql-backup-disaster-recovery`
2. `postgresql-migrations-schema-evolution`
3. `postgresql-monitoring-capacity-planning`
4. `postgresql-database-security`

### Incident: locks, deadlocks, or saturation

1. `postgresql-monitoring-capacity-planning`
2. `postgresql-transactions-concurrency`
3. `postgresql-query-optimization`
4. `postgresql-indexing-strategy`
5. `postgresql-backup-disaster-recovery` if recovery is required

## Universal database engineering protocol

Every relevant skill follows this workflow. The individual skill adds domain-specific steps and gates.

### Phase 1 - Business analysis

Before creating a schema:

- Understand the business domain and capabilities.
- Identify entities, attributes, operations, and ownership.
- Identify relationships, access patterns, volume, consistency, and retention.
- Do not start with random tables.

### Phase 2 - Data model design

Produce a design before implementation:

- Tables, columns, types, primary keys, foreign keys, unique/check constraints, nullability, defaults, indexes, referential actions, and tenant boundaries.
- For complex designs, produce an ERD or Mermaid diagram.
- Explain each important table and justify non-obvious types/nullability.

### Phase 3 - Schema review

Inspect normalization, redundancy, integrity, naming, relationships, indexes, access patterns, security, scalability, and evolution. Identify problems before generating migrations.

### Phase 4 - Implementation

Generate schema, versioned migrations, constraints, indexes, foreign keys, defaults, roles/permissions when required, RLS when required, and seed data only when appropriate. Keep DDL consistent with the application architecture.

### Phase 5 - Performance review

Evaluate expected queries, index usage, join complexity, plans, connections, growth, storage, write amplification, and locking. Do not optimize without evidence.

### Phase 6 - Security review

Evaluate permissions, injection, RLS, tenant isolation, destructive operations, sensitive data, credentials, migration safety, and backup security.

### Phase 7 - Validation

Verify schema correctness, referential integrity, constraint behavior, migration success, query performance, concurrent operations, recovery procedures, and application compatibility. Document unresolved risks.

## Database design workflow

```text
Requirements
  -> domain boundaries and ownership
  -> entities/relationships/ERD
  -> normalization and key decisions
  -> types and nullability
  -> constraints and referential actions
  -> tenant/security model
  -> access patterns and indexes
  -> migration and rollout plan
  -> tests
  -> backup/monitoring readiness
  -> production review
```

## Database review workflow

1. Confirm the business invariant and ownership.
2. Check the logical model before the physical model.
3. Check types and nullability.
4. Check keys, uniqueness, foreign keys, and deletion behavior.
5. Check tenant scope and cross-tenant paths.
6. Check indexes against real queries.
7. Check lock and migration safety.
8. Check roles, privileges, and RLS.
9. Check backup, restore, and monitoring readiness.
10. Check tests and document residual risk.

## Cross-reference map

- Architecture -> modeling, normalization, types, constraints, tenancy, migrations, monitoring.
- Modeling -> normalization, types, constraints, indexing.
- Normalization -> modeling, indexing, JSONB.
- Types -> JSONB, constraints, indexing.
- Indexing -> query optimization, partitioning, migrations, monitoring, JSONB.
- Query optimization -> indexing, partitioning, monitoring, transactions, JSONB.
- Partitioning -> query optimization, indexing, migrations, backup, monitoring, multitenancy.
- JSONB -> types, modeling, indexing, constraints, query optimization.
- Constraints -> modeling, normalization, transactions, multitenancy, migrations, testing.
- Transactions -> constraints, multitenancy, testing, monitoring, migrations.
- Multitenancy -> security, constraints, testing, partitioning, monitoring.
- Security -> multitenancy, migrations, backup, testing, monitoring.
- Migrations -> constraints, transactions, backup, testing, monitoring.
- Backup -> migrations, security, monitoring, partitioning, testing.
- Testing -> constraints, transactions, multitenancy, migrations, backup.
- Monitoring -> query optimization, indexing, partitioning, backup, transactions.

## When not to load a skill

- Do not load all 16 for a single-column change.
- Do not load query optimization before the logical model is sound.
- Do not load partitioning before measuring a large-table problem.
- Do not load backup/DR for a local schema draft; load it before production readiness.
- Do not use security as a substitute for correct constraints or RLS design.
- Do not use testing to compensate for an unowned or contradictory schema.

## Skill maintenance

- Keep each skill's `name` equal to its directory ID.
- Keep descriptions specific enough for discovery; do not use generic "database help" descriptions.
- Update the catalog when adding, removing, or renaming a skill.
- Keep cross-references by skill ID, not by filesystem path.
- Re-verify PostgreSQL version-specific claims when the target major changes.
- Preserve the separation of ownership: one skill owns a concern; others reference it.

## Limitations

- No skill can replace reading the actual application, migrations, and production evidence.
- PostgreSQL behavior depends on version, extensions, host, workload, and configuration.
- Examples are patterns, not copy-paste production DDL; adapt names, types, roles, and policies.
- Security and recovery require organizational controls outside the database.
- This catalog is guidance, not an executable migration or deployment system.
