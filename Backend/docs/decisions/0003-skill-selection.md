# ADR 0003 — Skills versionadas y seleccionables para IA

- **Estado**: aceptado
- **Fecha**: 2026-12-18
- **Área**: IA / generación de landings
- **Relacionado**: `requirements/06-domains-integrations-ai.md`, `requirements/02-api-contract.md`

## Contexto

Las landings generadas por el primer proveedor eran demasiado genéricas: bloques repetitivos y poca dirección de arte. El builder necesita que el usuario pueda elegir skills de diseño, copy y estructura, pero sin permitir prompt injection ni instrucciones arbitrarias desde el cliente.

La fuente de verdad de una skill es un archivo versionado en el repositorio; el runtime necesita catálogo dinámico, selección, versionado y auditoría.

## Decisión

- Las skills de IA viven en `Backend/content/skills/` (`catalog.json` + `<slug>/SKILL.md`).
- `npm run db:sync-skills` parsea el catálogo, calcula hash y publica versiones inmutables en PostgreSQL:
  - `skills`, `skill_versions`, `skill_bundles`, `skill_bundle_items`.
- El backend sirve `GET /api/ai/skills` con solo metadata pública (nunca `contentMd`).
- `POST /api/ai/landing` acepta `bundleId` y/o `skillIds` (máximo 4 seleccionables). Las skills obligatorias se aplican siempre.
- El backend resuelve versiones activas desde DB, compone el system prompt en servidor y guarda `skill_version_ids` y `plan` en `ai_generations`.
- DeepSeek usa dos fases: plan de dirección/estructura/copy y luego materialización a bloques válidos.
- El frontend muestra presets y skills individuales; el usuario también puede elegir “Automático”.
- Cambiar una skill requiere editar el archivo + ejecutar sync + actualizar docs/changelog. No se edita la DB manualmente.
- Skills de terceros (Taste Skill, Impeccable, Emil Kowalski) se incorporan como adaptaciones Markdown condensadas con atribución, sin scripts ni herramientas externas, y se ofrecen como seleccionables/preset (`craft-premium`) sin alterar las obligatorias freeform.

## Alternativas

- **Solo archivos**: simple, pero sin catálogo/versionado/auditoría por generación.
- **Solo DB**: permite cambios sin deploy, pero pierde revisión en git y se desincroniza del código.
- **Meter skills en el prompt del usuario**: rechazado por prompt injection y falta de trazabilidad.

## Consecuencias

### Positivas

- El usuario controla el resultado sin riesgo de inyectar system prompts.
- Reproducibilidad: cada generación guarda versiones usadas y plan.
- Catálogo dinámico y presets reutilizables.
- El pipeline de dos fases produce landings más específicas y variadas.

### Negativas / riesgos

- El sync de skills debe ejecutarse tras cambios de contenido (incluido en migraciones/seed y startup).
- Dos llamadas a DeepSeek aumentan latencia/coste; si el plan falla se degrada a una llamada.
- Las skills deben mantenerse concisas y alineadas con el contrato de `PageSchema`.
- El contenido de las skills es trusted input; cualquier futura edición administrativa requiere RBAC y revisión.
