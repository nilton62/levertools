---
name: database-normalization-design
description: Use when reviewing functional dependencies, 1NF through BCNF, update and delete anomalies, or deciding whether controlled denormalization is justified in a PostgreSQL schema. Pairs with relational-data-modeling and postgresql-data-types-standards.
---

# Database Normalization and Controlled Denormalization

## Mission

Keep transactional data consistent by default. Normalize until the model has a single authoritative place for each fact, then denormalize only with evidence, a documented synchronization owner, and a plan for detecting drift.

## Use this skill when

- Reviewing a schema for duplicated business facts.
- Explaining or resolving update, insert, or delete anomalies.
- Deciding between a normalized model, a materialized view, a summary table, or a duplicated column.
- Adding a cache or read model to a PostgreSQL schema.
- Reviewing a schema that evolved through many features without design review.

Do not use this skill to choose indexes or rewrite queries; load `postgresql-indexing-strategy` and `postgresql-query-optimization` after the logical model is settled.

## Required inputs

- Table definitions and sample rows.
- Business rules that determine uniqueness and dependency.
- Known functional dependencies and candidate keys.
- Read/write patterns, latency targets, and freshness requirements.
- Any existing denormalization and who updates it.

## Normal forms in practice

### 1NF — atomic values

- Each column holds one value of one type; no repeating groups.
- Arrays and JSONB are not automatically a 1NF violation, but they must not hide a relational child that needs its own identity, constraints, or queries.
- A comma-separated list of foreign keys is a modeling defect, not a shortcut.

### 2NF — no partial dependency

- Applies to tables with composite keys.
- Every non-key attribute must depend on the whole key, not part of it.
- Move attributes that depend on only one part into the table that owns that part.

### 3NF — no transitive dependency

- Non-key attributes must not depend on other non-key attributes.
- Example: `orders.customer_email` depends on `customer_id`, not directly on `order_id`; store it once on the customer, or treat it as an intentional immutable snapshot.
- 3NF is usually the right default for transactional tables.

### BCNF — every determinant is a candidate key

- Check cases with overlapping candidate keys.
- If a non-candidate-key column determines another column, split the relation.
- BCNF is a review tool; do not force it where a documented, constrained exception is simpler.

## Workflow

1. **List the facts.** For each table, state the business fact each row represents.
2. **List functional dependencies.** Write `X -> Y` for every rule the business enforces.
3. **Identify candidate keys.** Derive them from the dependencies, not from existing indexes.
4. **Test the normal forms.** Record violations and the anomaly each one causes.
5. **Normalize the logical model.** Move facts to their owning entity; remove partial and transitive dependencies.
6. **Re-check access patterns.** Confirm the normalized model can serve critical reads with reasonable joins and indexes.
7. **Evaluate denormalization.** Only after the normalized model is correct; compare cost, freshness, and failure modes.
8. **Document the decision.** Name the source of truth, the synchronization mechanism, and the reconciliation process.
9. **Validate with data.** Use realistic cardinalities; duplication that looks harmless at 100 rows can be wrong at 100 million.

## Anomaly tests

- **Insert anomaly:** Can a new independent fact be recorded without inventing a fake parent or NULL-filled row?
- **Update anomaly:** Does changing one business fact require updating multiple rows that can diverge?
- **Delete anomaly:** Does deleting one fact accidentally remove another independent fact?
- **Null ambiguity:** Does NULL mean "unknown", "not applicable", or "not loaded"? If more than one, the model is ambiguous.

## Controlled denormalization

Denormalization is acceptable when all of the following are true:

- The normalized query is proven too slow or operationally complex at realistic volume.
- The duplicated value has a clear source of truth.
- The write path that changes the source also updates or invalidates the copy.
- Staleness is bounded and acceptable to the product.
- A reconciliation job or test can detect drift.
- The cost of the extra write, storage, and failure handling is understood.

Preferred forms, in order:

1. **Index or query rewrite** — no duplicated data.
2. **Materialized view** — derived read model with an explicit refresh policy.
3. **Summary/aggregate table** — maintained transactionally or by a job, with a rebuild procedure.
4. **Generated column** — for deterministic expressions on the same row.
5. **Duplicated column** — last resort; document source, sync trigger, and drift checks.

Avoid:

- Copying a mutable foreign-key attribute into many rows unless it is an intentional immutable snapshot.
- Maintaining two writable copies of the same fact.
- Denormalizing before measuring the normalized plan.
- Using triggers to silently synchronize data without documenting the contract.

## Deliverables

- Dependency list and candidate keys.
- Normal-form findings with concrete anomalies.
- Normalized logical model changes.
- For each denormalization: source of truth, write path, freshness, reconciliation, and rollback.
- Open risks.

## Validation gates

- [ ] Every table has a stated business fact and candidate key.
- [ ] No non-key attribute depends on only part of a composite key.
- [ ] No non-key attribute depends on another non-key attribute without justification.
- [ ] Insert, update, and delete anomalies have been tested.
- [ ] NULL meaning is documented per nullable column.
- [ ] Each denormalization has one source of truth and a synchronization owner.
- [ ] Staleness is bounded and acceptable.
- [ ] A reconciliation or drift test exists.
- [ ] The normalized alternative was measured, not assumed.

## Anti-patterns

- "We normalized it later" with no migration plan.
- Duplicated names, emails, prices, or statuses updated by multiple code paths.
- Summary tables with no rebuild procedure.
- Materialized views refreshed without considering locks and freshness.
- Using JSONB to avoid resolving a genuine relational dependency.
- Adding columns for every report until the table has multiple meanings.

## Cross-references

- `relational-data-modeling` for entities, keys, and relationships.
- `postgresql-data-types-standards` for column semantics.
- `postgresql-jsonb-data-design` when flexible attributes are being considered.
- `postgresql-indexing-strategy` for query-driven alternatives to denormalization.
- `postgresql-transactions-concurrency` for transactional synchronization.

## References

- PostgreSQL constraints: https://www.postgresql.org/docs/current/ddl-constraints.html
- PostgreSQL materialized views: https://www.postgresql.org/docs/current/rules-materializedviews.html
- PostgreSQL generated columns: https://www.postgresql.org/docs/current/ddl-generated-columns.html
