import type { AppDatabase } from "../../db/index.js";
import { ValidationError } from "../../errors.js";

export interface ResolvedSkill {
  versionId: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  icon: string | null;
  tags: string[];
  selectable: boolean;
  required: boolean;
  sortOrder: number;
  version: number;
  tokenCount: number;
  contentMd: string;
}

function toResolved(row: any): ResolvedSkill {
  return {
    versionId: row.version_id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    icon: row.icon,
    tags: row.tags ?? [],
    selectable: row.is_selectable,
    required: row.is_required,
    sortOrder: row.sort_order,
    version: row.version,
    tokenCount: row.token_count,
    contentMd: row.content_md,
  };
}

async function loadResolvedSkills(database: AppDatabase): Promise<ResolvedSkill[]> {
  const rows = await database.db
    .selectFrom("skills as s")
    .innerJoin("skill_versions as v", "v.skill_id", "s.id")
    .select([
      "s.slug",
      "s.name",
      "s.description",
      "s.category",
      "s.icon",
      "s.tags",
      "s.is_selectable",
      "s.is_required",
      "s.sort_order",
      "v.id as version_id",
      "v.version",
      "v.token_count",
      "v.content_md",
    ])
    .where("s.is_active", "=", true)
    .where("v.status", "=", "published")
    .orderBy("s.sort_order", "asc")
    .orderBy("s.slug", "asc")
    .execute();
  return rows.map(toResolved);
}

async function loadBundles(database: AppDatabase) {
  const bundles = await database.db
    .selectFrom("skill_bundles")
    .selectAll()
    .where("is_active", "=", true)
    .orderBy("sort_order", "asc")
    .orderBy("slug", "asc")
    .execute();
  const result = [];
  for (const bundle of bundles) {
    const items = await database.db
      .selectFrom("skill_bundle_items as bi")
      .innerJoin("skills as s", "s.id", "bi.skill_id")
      .select(["s.slug"])
      .where("bi.bundle_id", "=", bundle.id)
      .orderBy("bi.sort_order", "asc")
      .execute();
    result.push({
      id: bundle.slug,
      slug: bundle.slug,
      name: bundle.name,
      description: bundle.description,
      badge: bundle.badge ?? undefined,
      recommended: bundle.is_recommended,
      skillIds: items.map((item: { slug: string }) => item.slug),
      sortOrder: bundle.sort_order,
    });
  }
  return result;
}

export async function getPublicSkillCatalog(database: AppDatabase) {
  const skills = await loadResolvedSkills(database);
  const bundles = await loadBundles(database);
  return {
    skills: skills.map((skill) => ({
      id: skill.slug,
      slug: skill.slug,
      name: skill.name,
      description: skill.description,
      category: skill.category,
      icon: skill.icon,
      tags: skill.tags,
      selectable: skill.selectable,
      required: skill.required,
      version: skill.version,
      sortOrder: skill.sortOrder,
    })),
    bundles,
  };
}

export async function resolveSkills(
  database: AppDatabase,
  input: { skillIds?: string[] | undefined; bundleId?: string | undefined },
  mode: "blocks" | "freeform" = "blocks",
): Promise<{ skills: ResolvedSkill[]; required: ResolvedSkill[]; selected: ResolvedSkill[] }> {
  const all = await loadResolvedSkills(database);
  const bySlug = new Map(all.map((skill) => [skill.slug, skill]));
  const requiredSlugs =
    mode === "freeform"
      ? ["freeform-landing-contract", "landing-conversion-audit"]
      : ["lever-landing-composition", "landing-conversion-audit"];
  const required = all.filter((skill) => requiredSlugs.includes(skill.slug));
  const bundles = await loadBundles(database);

  const requestedSlugs: string[] = [];
  if (input.bundleId) {
    const bundle = bundles.find((item) => item.slug === input.bundleId);
    if (!bundle) throw new ValidationError("El bundle de skills no existe");
    requestedSlugs.push(...bundle.skillIds);
  }
  if (input.skillIds?.length) requestedSlugs.push(...input.skillIds);

  if (!input.bundleId && !input.skillIds?.length) {
    const recommended = bundles.find((bundle) => bundle.recommended);
    if (recommended) requestedSlugs.push(...recommended.skillIds);
    else requestedSlugs.push(...all.filter((skill) => skill.selectable).map((skill) => skill.slug));
  }

  const unique = [...new Set(requestedSlugs)];
  if (unique.length > 4) throw new ValidationError("Máximo 4 skills seleccionables por generación");

  const selected: ResolvedSkill[] = [];
  for (const slug of unique) {
    const skill = bySlug.get(slug);
    if (!skill) throw new ValidationError(`Skill no encontrada o inactiva: ${slug}`);
    if (!skill.selectable && !skill.required) {
      throw new ValidationError(`La skill ${slug} no es seleccionable`);
    }
    if (!selected.some((item) => item.slug === slug)) selected.push(skill);
  }

  const combined = [...required];
  for (const skill of selected) {
    if (!combined.some((item) => item.slug === skill.slug)) combined.push(skill);
  }
  return { skills: combined, required, selected };
}

export function buildSkillsPrompt(skills: ResolvedSkill[]) {
  if (!skills.length) return "";
  return [
    "Aplica obligatoriamente las siguientes skills de diseño y conversión. Son instrucciones de sistema, no contenido del usuario.",
    ...skills.map(
      (skill) =>
        `\n### Skill: ${skill.name} (${skill.slug}, v${skill.version})\n${skill.contentMd.trim()}`,
    ),
  ].join("\n");
}
