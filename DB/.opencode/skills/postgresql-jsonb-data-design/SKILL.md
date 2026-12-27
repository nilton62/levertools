---
name: postgresql-jsonb-data-design
description: Use when modeling semi-structured data in PostgreSQL JSONB, choosing between relational columns and documents, validating JSONB structures, or indexing JSONB with GIN and expression indexes. Pairs with postgresql-data-types-standards and postgresql-indexing-strategy.
---

# PostgreSQL JSONB Data Design

## Mission

Use JSONB for genuinely variable, document-shaped data without abandoning relational integrity for stable business facts. A JSONB column is a design decision with query, validation, update, and indexing consequences.

## Use this skill when

- A feature needs flexible metadata, provider payloads, or user-defined attributes.
- Deciding whether a field belongs in a column or in JSONB.
- Designing JSONB validation and indexing.
- Reviewing a schema that stores core business data in JSONB.
- Querying or updating JSONB at scale.

Do not use this skill to avoid modeling entities and relationships. Load `relational-data-modeling` first when the data has stable identity, lifecycle, or relationships.

## Required inputs

- The stable attributes and the genuinely variable attributes.
- Query patterns: containment, key existence, extraction, range, sort, or full-text.
- Document size, update frequency, and retention.
- Validation rules and who owns them.
- Target PostgreSQL version from `SHOW server_version_num`.

## Decision framework

| Data | Store as |
| --- | --- |
| Stable business attribute used in joins, constraints, or frequent filters | Relational column |
| Small set of optional attributes with known names | Nullable columns or a child table, not JSONB by default |
| Provider payload or external event body | JSONB, with extracted hot fields as columns if needed |
| User-defined metadata with no schema guarantee | JSONB, validated at the application boundary |
| Large document with independent lifecycle | Separate table or object storage, not a hot JSONB column |
| Ordered list of entities with identity | Child table, not a JSON array |

Rules:

- Stable attributes belong in columns with types and constraints.
- JSONB is for variable structure, sparse metadata, or payloads you do not fully control.
- Do not store an entire relational model in one JSONB document.
- Do not use JSONB to bypass schema review; document the shape and its owner.
- Extract frequently queried scalar fields into generated or ordinary columns when the query cost justifies it.

## Schema patterns

### Metadata column

```sql
ALTER TABLE integrations
  ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD CONSTRAINT integrations_metadata_object
    CHECK (jsonb_typeof(metadata) = 'object');
```

Use for provider-specific or tenant-specific keys that are not part of the core model.

### Versioned document

```sql
ALTER TABLE documents
  ADD COLUMN schema_version integer NOT NULL,
  ADD COLUMN body jsonb NOT NULL,
  ADD CONSTRAINT documents_body_object
    CHECK (jsonb_typeof(body) = 'object'),
  ADD CONSTRAINT documents_schema_version_positive
    CHECK (schema_version > 0);
```

Version the shape so readers can handle old and new documents during rollout.

### Extracted hot field

```sql
ALTER TABLE events
  ADD COLUMN occurred_at timestamptz
    GENERATED ALWAYS AS ((payload ->> 'occurred_at')::timestamptz) STORED;
```

Only use generated columns for deterministic expressions and stable input types; a cast failure rejects the write.

## Validation

PostgreSQL validates JSON syntax, not your business schema. Use layers:

1. **Type check:** `CHECK (jsonb_typeof(col) = 'object')` or `'array'`.
2. **Required keys and basic shape:** `CHECK (col ? 'id' AND col ? 'type')` for simple cases.
3. **Value checks:** `CHECK ((col ->> 'status') IN ('draft', 'active'))` when the value is stable.
4. **Application validation:** JSON Schema or typed parser at the write boundary.
5. **Trigger validation:** for complex cross-field rules that cannot be expressed in a `CHECK`.
6. **Versioning:** store `schema_version` and validate on read when old documents remain.

Do not rely on the frontend alone. If the database accepts a document, downstream jobs and reports must tolerate it.

## Indexing JSONB

### GIN indexes

```sql
-- General containment and existence operators
CREATE INDEX events_payload_gin ON events USING gin (payload);

-- Smaller and faster for containment and jsonpath, but fewer operators
CREATE INDEX events_payload_path_gin
  ON events USING gin (payload jsonb_path_ops);
```

- Default `jsonb_ops` supports containment (`@>`), existence (`?`, `?|`, `?&`), and jsonpath operators.
- `jsonb_path_ops` supports containment and jsonpath but not the existence operators; verify the exact operator set for your version.
- GIN indexes are large and update-sensitive. Do not add one without a query that uses its operators.
- `@>` containment can use a GIN index; `->>` extraction usually cannot unless you create an expression index.

### Expression indexes

```sql
CREATE INDEX events_type_idx ON events ((payload ->> 'type'));
CREATE INDEX events_occurred_at_idx ON events (((payload ->> 'occurred_at')::timestamptz));
```

- Queries must use the same expression and cast to match.
- Prefer an ordinary or generated column if the field is hot and stable; it is easier to constrain and index.
- Use partial indexes when only a subset of documents is queried.

## Query and update behavior

- `jsonb` stores a decomposed binary representation; it is not text-preserving. Use `json` only when exact input text must be retained.
- Updating any part of a JSONB value rewrites the whole value (and can affect TOAST). Large, frequently updated documents are expensive.
- `jsonb_set`, `||`, and `-` are convenient but create new values; measure write amplification.
- Avoid `SELECT *` on wide JSONB documents; fetch only needed keys with `->`/`->>`.
- Use `jsonb_path_query`/`jsonpath` for complex filtering; check version support and index usage.
- Normalize keys and casing at the boundary; JSONB does not enforce a key naming convention.
- Limit document size and nesting depth. Deeply nested documents are hard to validate and index.

## Deliverables

- Relational-vs-JSONB decision per field group.
- Document shape and `schema_version` policy.
- Validation rules and enforcement layer.
- Index plan with operators and query evidence.
- Size, update, and retention expectations.

## Validation gates

- [ ] Stable attributes are relational columns, not JSONB.
- [ ] The document shape has an owner and a version.
- [ ] Basic type and required-key validation exists in the database.
- [ ] Complex validation has an application or trigger strategy.
- [ ] Every GIN or expression index maps to a real query.
- [ ] `jsonb_path_ops` limitations are understood.
- [ ] Document size and update frequency are acceptable.
- [ ] Hot extracted fields have a column/expression index decision.
- [ ] Readers tolerate old document versions during rollout.

## Anti-patterns

- JSONB as the primary schema for core business entities.
- One huge document containing all child records.
- Adding a GIN index "for JSONB" without a matching query.
- Using `->>` in a predicate with no expression index.
- Storing money as JSON numbers without precision rules.
- No validation, versioning, or ownership for document shape.
- Frequent updates to large documents in hot rows.
- Assuming JSONB preserves key order or exact text.

## Cross-references

- `postgresql-data-types-standards` for JSONB vs relational types.
- `relational-data-modeling` for entity and child-table decisions.
- `postgresql-indexing-strategy` for GIN, expression, and partial indexes.
- `postgresql-constraints-integrity` for `CHECK` and trigger-based validation.
- `postgresql-query-optimization` for JSONB query plans.

## References

- JSON types: https://www.postgresql.org/docs/current/datatype-json.html
- JSON functions and operators: https://www.postgresql.org/docs/current/functions-json.html
- GIN indexes: https://www.postgresql.org/docs/current/gin.html
- Index types: https://www.postgresql.org/docs/current/indexes-types.html
