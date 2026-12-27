import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { AppDatabase } from "./index.js";

interface CatalogSkill {
  slug: string;
  file: string;
  name: string;
  description: string;
  category: string;
  icon?: string;
  tags?: string[];
  selectable?: boolean;
  required?: boolean;
  sortOrder?: number;
}

interface CatalogBundle {
  slug: string;
  name: string;
  description: string;
  badge?: string;
  recommended?: boolean;
  skillSlugs: string[];
  sortOrder?: number;
}

interface Catalog {
  skills: CatalogSkill[];
  bundles: CatalogBundle[];
}

function loadCatalog() {
  const root = resolve(process.cwd(), "content", "skills");
  const catalog = JSON.parse(readFileSync(resolve(root, "catalog.json"), "utf8")) as Catalog;
  return { root, catalog };
}

function contentHash(content: string) {
  return createHash("sha256").update(content).digest("hex");
}

export async function syncSkills(
  database: AppDatabase,
  log?: { info: (msg: string) => void },
): Promise<{ skills: number; versions: number; bundles: number }> {
  const { root, catalog } = loadCatalog();
  let versionsCreated = 0;

  for (const item of catalog.skills) {
    const content = readFileSync(resolve(root, item.file), "utf8");
    const hash = contentHash(content);
    const existing = await database.db
      .selectFrom("skills")
      .select("id")
      .where("slug", "=", item.slug)
      .executeTakeFirst();

    let skillId: string;
    if (existing) {
      skillId = existing.id;
      await database.db
        .updateTable("skills")
        .set({
          name: item.name,
          description: item.description,
          category: item.category,
          icon: item.icon ?? null,
          tags: item.tags ?? [],
          is_selectable: item.selectable ?? true,
          is_required: item.required ?? false,
          sort_order: item.sortOrder ?? 0,
          is_active: true,
          updated_at: new Date(),
        })
        .where("id", "=", skillId)
        .execute();
    } else {
      skillId = randomUUID();
      await database.db
        .insertInto("skills")
        .values({
          id: skillId,
          slug: item.slug,
          name: item.name,
          description: item.description,
          category: item.category,
          icon: item.icon ?? null,
          tags: item.tags ?? [],
          is_selectable: item.selectable ?? true,
          is_required: item.required ?? false,
          sort_order: item.sortOrder ?? 0,
          is_active: true,
        })
        .execute();
    }

    const published = await database.db
      .selectFrom("skill_versions")
      .select(["id", "content_hash"])
      .where("skill_id", "=", skillId)
      .where("status", "=", "published")
      .orderBy("version", "desc")
      .executeTakeFirst();

    if (published?.content_hash === hash) continue;

    const maxRow = await database.db
      .selectFrom("skill_versions")
      .select((eb: any) => eb.fn.max("version").as("version"))
      .where("skill_id", "=", skillId)
      .executeTakeFirst();
    const nextVersion = Number((maxRow as { version?: number } | undefined)?.version ?? 0) + 1;

    await database.db.transaction().execute(async (trx) => {
      await trx
        .updateTable("skill_versions")
        .set({ status: "archived" })
        .where("skill_id", "=", skillId)
        .where("status", "=", "published")
        .execute();
      await trx
        .insertInto("skill_versions")
        .values({
          id: randomUUID(),
          skill_id: skillId,
          version: nextVersion,
          content_md: content,
          content_hash: hash,
          token_count: Math.ceil(content.length / 4),
          status: "published",
          published_at: new Date(),
        })
        .execute();
    });
    versionsCreated += 1;
  }

  for (const bundle of catalog.bundles) {
    const existing = await database.db
      .selectFrom("skill_bundles")
      .select("id")
      .where("slug", "=", bundle.slug)
      .executeTakeFirst();
    let bundleId: string;
    if (existing) {
      bundleId = existing.id;
      await database.db
        .updateTable("skill_bundles")
        .set({
          name: bundle.name,
          description: bundle.description,
          badge: bundle.badge ?? null,
          is_recommended: bundle.recommended ?? false,
          sort_order: bundle.sortOrder ?? 0,
          is_active: true,
          updated_at: new Date(),
        })
        .where("id", "=", bundleId)
        .execute();
      await database.db.deleteFrom("skill_bundle_items").where("bundle_id", "=", bundleId).execute();
    } else {
      bundleId = randomUUID();
      await database.db
        .insertInto("skill_bundles")
        .values({
          id: bundleId,
          slug: bundle.slug,
          name: bundle.name,
          description: bundle.description,
          badge: bundle.badge ?? null,
          is_recommended: bundle.recommended ?? false,
          sort_order: bundle.sortOrder ?? 0,
          is_active: true,
        })
        .execute();
    }

    for (const [index, skillSlug] of bundle.skillSlugs.entries()) {
      const skill = await database.db
        .selectFrom("skills")
        .select("id")
        .where("slug", "=", skillSlug)
        .executeTakeFirst();
      if (!skill) throw new Error(`Unknown skill in bundle ${bundle.slug}: ${skillSlug}`);
      await database.db
        .insertInto("skill_bundle_items")
        .values({ bundle_id: bundleId, skill_id: skill.id, sort_order: index })
        .execute();
    }
  }

  log?.info(
    `Skills synchronized: ${catalog.skills.length} skills, ${versionsCreated} new versions, ${catalog.bundles.length} bundles`,
  );
  return {
    skills: catalog.skills.length,
    versions: versionsCreated,
    bundles: catalog.bundles.length,
  };
}
