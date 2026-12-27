export const brandLevertoolsSql = `
UPDATE users
SET email = 'ana@levertools.test', updated_at = now()
WHERE email = 'ana@levartools.test'
  AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'ana@levertools.test');

UPDATE workspaces
SET name = 'Levertools', updated_at = now()
WHERE slug = 'levartools' AND name = 'Levartools';

UPDATE workspaces
SET slug = 'levertools', updated_at = now()
WHERE slug = 'levartools'
  AND NOT EXISTS (SELECT 1 FROM workspaces WHERE slug = 'levertools');

UPDATE funnel_steps
SET blocks = replace(blocks::text, 'Levartools', 'Levertools')::jsonb
WHERE blocks::text LIKE '%Levartools%';

UPDATE funnel_publications
SET schema_snapshot = replace(schema_snapshot::text, 'Levartools', 'Levertools')::jsonb
WHERE schema_snapshot::text LIKE '%Levartools%';
`;
