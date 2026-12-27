---
name: postgresql-database-architecture
description: Use when designing or reviewing the overall PostgreSQL data architecture for a SaaS or multi-service system, including schema boundaries, table ownership, naming, domain separation, lifecycle, and scalability. Not for single-query tuning; pair with relational-data-modeling and database-normalization-design.
---

# PostgreSQL Database Architecture

## Mission

Act as a principal database architect. Turn business capabilities into a database structure that is understandable, owned, evolvable, and appropriately scalable. Do not start from tables; start from the business and its rules.

## Use this skill when

- Designing a new PostgreSQL database or a new business domain.
- Deciding schema boundaries, table ownership, or service boundaries.
- Reviewing a schema that has become a shared dumping ground.
- Planning long-term growth, retention, archival, or database lifecycle.
- Writing an architecture decision record for a database decision.

Do not use this skill for a single slow query, an index choice, or a migration runbook. Load `postgresql-query-optimization`, `postgresql-indexing-strategy`, or `postgresql-migrations-schema-evolution` for those.

## Required inputs

Establish or explicitly state assumptions for:

- Business capabilities and the nouns/verbs of the domain.
- Who owns each record and who may change it.
- Expected data volume, growth rate, read/write mix, and latency targets.
- Consistency, retention, audit, residency, and deletion requirements.
- Deploy model: single service, modular monolith, or multiple services.
- Target PostgreSQL version from `SHOW server_version_num`.

If the business model is unclear, stop and clarify the domain before proposing tables.

## Workflow

1. **Map capabilities to domains.** List capabilities, not screens. A domain is a coherent area of responsibility with its own rules and vocabulary.
2. **Define boundaries.** For each domain, list the entities it owns, the data it reads from other domains, and the data it must not write.
3. **Choose schema organization.** Default to one application schema (for example `app`) per service or modular monolith. Use schema-per-domain only when ownership, permissions, or deployment boundaries justify it.
4. **Assign table ownership.** Every table has exactly one owning module. Document cross-domain reads; forbid cross-domain writes except through the owner.
5. **Choose identity and tenancy.** Decide surrogate keys, tenant keys, and whether tenant isolation is application-level, constraint-level, or RLS-level. See `postgresql-multitenancy-architecture`.
6. **Plan lifecycle.** Define creation, update, archival, soft-delete, hard-delete, and retention behavior for each major entity.
7. **Validate against access patterns.** Identify top queries and write paths. Confirm the model can serve them without premature partitioning or denormalization.
8. **Record decisions.** Write an ADR for boundaries, key strategy, tenancy, and any irreversible choice.
9. **Review before implementation.** Run the validation gates below, then produce the schema.

## Schema organization rules

- Separate the logical model (entities, rules, relationships) from physical choices (types, indexes, partitioning). Storage optimization must not rename or distort domain concepts.
- Prefer one schema with clear table ownership over many schemas with fuzzy ownership.
- Reserve `public` for extensions or explicitly shared objects; revoke `CREATE` on `public` from normal application roles.
- Do not create one schema per tenant unless you have a specific isolation, regulatory, or operational reason and have planned migrations, connections, and backups for it.
- Shared lookup tables belong to a clearly named domain, not to an unowned `common` schema.
- Cross-domain database views are read models. They do not transfer write ownership.
- Migration tooling must know which schema owns each object.

## Naming and ownership conventions

Adopt and document one convention. A practical default:

- Schemas and tables: `snake_case`, plural table names (`invoices`, `invoice_lines`).
- Columns: `snake_case`, singular (`customer_id`, `created_at`).
- Primary keys: `id`; foreign keys: `<entity>_id`; booleans: `is_` or `has_`; timestamps: `_at`; dates: `_on`; counts: `_count`.
- Constraints: `pk_<table>`, `fk_<table>__<ref>`, `uq_<table>__<cols>`, `ck_<table>__<rule>`, `ix_<table>__<cols>`.
- Avoid reserved words and quoted identifiers. Keep identifiers under PostgreSQL's 63-byte limit.
- Never encode tenant, environment, or shard in a table name unless the physical design truly requires it.

## Scalability and evolution

- Design for current volume plus a documented growth horizon; do not design for hypothetical internet scale.
- Partition only after measuring table size, query patterns, and retention needs. See `postgresql-scalability-partitioning`.
- Keep hot transactional tables narrow; move large documents, blobs, and history to separate tables.
- Plan expand/contract schema evolution so old and new application versions can coexist during deploys. See `postgresql-migrations-schema-evolution`.
- Record the revisit trigger for every temporary compromise (for example, "revisit partitioning at 100M rows or 2 TB").

## Architecture decision record template

```markdown
# ADR: <decision>

## Context
Business capability, volume, access patterns, constraints.

## Decision
Schema boundaries, ownership, keys, tenancy, lifecycle.

## Alternatives considered
Why the rejected options were worse for this context.

## Consequences
Operational cost, migration path, known risks, revisit trigger.
```

## Deliverables

- Domain map with owners and boundaries.
- Schema map or Mermaid ER diagram at the domain level.
- Table ownership list.
- Key, tenancy, deletion, and retention decisions.
- ADRs for irreversible or expensive-to-change choices.
- Open risks and assumptions.

## Validation gates

- [ ] Every table maps to a business entity, relationship, or explicitly justified read model.
- [ ] Every table has one owning domain.
- [ ] No domain writes another domain's tables directly.
- [ ] Schema organization matches ownership and deploy boundaries.
- [ ] Naming and constraint conventions are documented and applied.
- [ ] Identity, tenancy, deletion, and retention behavior are explicit.
- [ ] Access patterns and volume have been checked against the design.
- [ ] Partitioning and denormalization are deferred unless evidence requires them.
- [ ] An ADR exists for boundaries, keys, tenancy, and irreversible choices.

## Anti-patterns

- A single `app` schema with no ownership and no boundaries.
- Schema-per-tenant by default, with no migration or connection strategy.
- One table per UI screen or per API endpoint.
- Polymorphic `entity_type`/`entity_id` links without integrity planning.
- Premature partitioning, sharding, or denormalization.
- UUIDs everywhere without evaluating locality, index size, or generation order.
- Undocumented cross-domain writes and reporting queries against transactional tables.

## Cross-references

- `relational-data-modeling` for entities, relationships, keys, and ERDs.
- `database-normalization-design` for normalization and controlled denormalization.
- `postgresql-data-types-standards` for column type decisions.
- `postgresql-constraints-integrity` for database-enforced invariants.
- `postgresql-multitenancy-architecture` for tenant boundaries and RLS.
- `postgresql-migrations-schema-evolution` for safe evolution.
- `postgresql-monitoring-capacity-planning` for growth evidence.

## References

- PostgreSQL schemas: https://www.postgresql.org/docs/current/ddl-schemas.html
- PostgreSQL identifiers and limits: https://www.postgresql.org/docs/current/sql-syntax-lexical.html
- PostgreSQL DDL: https://www.postgresql.org/docs/current/ddl.html
