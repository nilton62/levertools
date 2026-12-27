import { createHash, randomUUID } from "node:crypto";
import argon2 from "argon2";
import type { AppDatabase } from "./index.js";

const workspaceId = "11111111-1111-4111-8111-111111111111";
const userId = "22222222-2222-4222-8222-222222222222";
const domainActiveId = "44444444-4444-4444-8444-444444444444";

const funnelDraftId = "33333333-3333-4333-8333-333333333331";
const funnelPublishedId = "33333333-3333-4333-8333-333333333332";
const funnelArchivedId = "33333333-3333-4333-8333-333333333333";

type SeedStep = {
  id: string;
  type: "landing" | "opt-in" | "sales" | "thank-you" | "checkout";
  name: string;
  themeId: string;
  blocks: unknown[];
};

function block(id: string, type: string, props: Record<string, unknown>, children?: unknown[]) {
  return { id, type, order: 0, props, ...(children ? { children } : {}) };
}

function landingBlocks(prefix: string): unknown[] {
  return [
    block(`${prefix}-b1`, "hero", {
      kicker: "Matcha ceremonial",
      title: "Descubre el matcha que impulsa tu energía",
      subtitle: "Ceremonial, orgánico y directo a tu puerta.",
      cta: "Quiero mi matcha",
      url: "#",
    }),
    block(`${prefix}-b2`, "text", {
      text: "Envío gratis en pedidos superiores a 30 €. Sin suscripciones, sin compromiso.",
    }),
    block(`${prefix}-b3`, "image", {
      alt: "Matcha ceremonial en un bol",
      label: "Imagen del producto",
    }),
    block(`${prefix}-b4`, "section", { direction: "vertical" }, [
      block(`${prefix}-b4-h`, "headline", { title: "Matcha que se nota" }),
      block(`${prefix}-b4-c`, "card", {
        title: "Origen directo",
        text: "Hojas seleccionadas de Uji, Japón.",
        cta: "Ver origen",
        url: "#",
      }),
    ]),
    block(`${prefix}-b5`, "testimonial", {
      quote: "El mejor matcha que he probado. Se nota la calidad.",
      author: "Lucía, cliente",
    }),
    block(`${prefix}-b6`, "faq", {
      title: "Preguntas frecuentes",
      items: [
        { title: "¿Cuánto tarda el envío?", text: "Entre 24 y 48 horas en península." },
        { title: "¿Es ceremonial?", text: "Sí, grado ceremonial y orgánico." },
      ],
    }),
    block(`${prefix}-b7`, "cta", {
      title: "Empieza tu ritual hoy",
      text: "Únete a la lista y recibe un 10 % en tu primer pedido.",
      cta: "Quiero mi 10 %",
      url: "#",
    }),
    block(`${prefix}-b8`, "footer", {
      text: "© 2026 Matcha Levertools",
      links: [
        { label: "Privacidad", url: "#" },
        { label: "Términos", url: "#" },
      ],
    }),
  ];
}

function optInBlocks(prefix: string): unknown[] {
  return [
    block(`${prefix}-b1`, "headline", { title: "Recibe la guía de matcha" }),
    block(`${prefix}-b2`, "text", {
      text: "7 recetas, tiempos de batido y cómo elegir tu matcha.",
    }),
    block(`${prefix}-b3`, "form", {
      title: "Tus datos",
      buttonLabel: "Enviar guía",
      placeholder: "tu@email.com",
    }),
  ];
}

function thankYouBlocks(prefix: string): unknown[] {
  return [
    block(`${prefix}-b1`, "headline", { title: "¡Listo!" }),
    block(`${prefix}-b2`, "text", {
      text: "Revisa tu correo. Si no llega en unos minutos, revisa spam.",
    }),
    block(`${prefix}-b3`, "button", { label: "Volver al inicio", url: "/" }),
  ];
}

function stepsFor(kind: "draft" | "published" | "archived"): SeedStep[] {
  const landingId = randomUUID();
  const optInId = randomUUID();
  const thankYouId = randomUUID();
  if (kind === "archived") {
    return [
      {
        id: landingId,
        type: "landing",
        name: "Landing",
        themeId: "neon",
        blocks: landingBlocks(landingId),
      },
    ];
  }
  return [
    {
      id: landingId,
      type: "landing",
      name: "Landing",
      themeId: kind === "published" ? "minimal" : "aurora",
      blocks: landingBlocks(landingId),
    },
    {
      id: optInId,
      type: "opt-in",
      name: "Captura de leads",
      themeId: kind === "published" ? "minimal" : "aurora",
      blocks: optInBlocks(optInId),
    },
    {
      id: thankYouId,
      type: "thank-you",
      name: "Gracias",
      themeId: kind === "published" ? "minimal" : "aurora",
      blocks: thankYouBlocks(thankYouId),
    },
  ];
}

async function insertFunnel(
  database: AppDatabase,
  input: {
    id: string;
    name: string;
    slug: string;
    status: "draft" | "published" | "archived";
    themeId?: string;
    domainId?: string;
    conversions: number;
    visitors: number;
    createdAt: string;
    updatedAt: string;
    steps: SeedStep[];
  },
) {
  await database.db
    .insertInto("funnels")
    .values({
      id: input.id,
      workspace_id: workspaceId,
      name: input.name,
      slug: input.slug,
      status: input.status,
      domain_id: input.domainId ?? null,
      theme_id: input.themeId ?? null,
      site_id: `site_fun_${input.id.replaceAll("-", "")}`,
      conversions: input.conversions,
      visitors: input.visitors,
      created_at: input.createdAt,
      updated_at: input.updatedAt,
    })
    .execute();

  for (const [index, step] of input.steps.entries()) {
    await database.db
      .insertInto("funnel_steps")
      .values({
        id: step.id,
        workspace_id: workspaceId,
        funnel_id: input.id,
        type: step.type,
        name: step.name,
        slug:
          index === 0
            ? input.slug
            : `${input.slug.slice(0, 80 - `-paso-${index + 1}`.length)}-paso-${index + 1}`,
        is_root: index === 0,
        position: index,
        theme_id: step.themeId,
        max_width: 1100,
        tokens: null,
        blocks: JSON.stringify(step.blocks),
      })
      .execute();
  }

  if (input.status === "published") {
    const snapshot = {
      version: 1,
      meta: { title: input.name, description: "", slug: input.slug },
      themeId: input.themeId ?? "minimal",
      settings: { maxWidth: 1100, background: "theme", fontFamily: "sans" },
      blocks: input.steps[0]?.blocks ?? [],
    };
    await database.db
      .insertInto("funnel_publications")
      .values({
        id: randomUUID(),
        workspace_id: workspaceId,
        funnel_id: input.id,
        revision: 1,
        schema_snapshot: snapshot,
        content_hash: createHash("sha256").update(JSON.stringify(snapshot)).digest("hex"),
        published_by: userId,
      })
      .execute();
  }
}

export async function seedDatabase(database: AppDatabase, log?: { info: (msg: string) => void }) {
  const existing = await database.db
    .selectFrom("users")
    .select("id")
    .where("email", "=", "ana@levertools.test")
    .executeTakeFirst();
  if (existing) {
    log?.info("Demo data already present");
    return;
  }

  const passwordHash = await argon2.hash("lever12345678", {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  await database.db
    .insertInto("workspaces")
    .values({
      id: workspaceId,
      name: "Levertools",
      slug: "levertools",
      plan: "pro",
      timezone: "Europe/Madrid",
      language: "es",
    })
    .execute();

  await database.db
    .insertInto("users")
    .values({
      id: userId,
      email: "ana@levertools.test",
      name: "Ana Torres",
      password_hash: passwordHash,
      email_verified_at: new Date(),
    })
    .execute();

  await database.db
    .insertInto("memberships")
    .values({ workspace_id: workspaceId, user_id: userId, role: "owner" })
    .execute();

  await database.db
    .insertInto("notification_preferences")
    .values({
      user_id: userId,
      workspace_id: workspaceId,
      publications: true,
      errors: true,
      weekly_digest: false,
    })
    .execute();

  await database.db
    .insertInto("domains")
    .values([
      {
        id: domainActiveId,
        workspace_id: workspaceId,
        hostname: "www.cliente-demo.com",
        apex_hostname: "cliente-demo.com",
        redirect_apex: true,
        site_id: `site_dom_${domainActiveId.replaceAll("-", "")}`,
        status: "pending",
        is_primary: false,
        verification_token: "seed-active",
      },
    ])
    .execute();

  const draftSteps = stepsFor("draft");
  const publishedSteps = stepsFor("published");
  const archivedSteps = stepsFor("archived");

  await insertFunnel(database, {
    id: funnelDraftId,
    name: "Funnels 1 - matcha",
    slug: "funnels-1-matcha",
    status: "draft",
    conversions: 20,
    visitors: 740,
    createdAt: "2026-11-28T09:00:00.000Z",
    updatedAt: "2026-12-09T16:30:00.000Z",
    steps: draftSteps,
  });
  await insertFunnel(database, {
    id: funnelPublishedId,
    name: "Funnels 10 - matcha",
    slug: "funnels-10-matcha",
    status: "published",
    themeId: "minimal",
    domainId: domainActiveId,
    conversions: 10,
    visitors: 320,
    createdAt: "2026-11-20T11:00:00.000Z",
    updatedAt: "2026-12-08T10:15:00.000Z",
    steps: publishedSteps,
  });
  await insertFunnel(database, {
    id: funnelArchivedId,
    name: "Funnels 2 - filo",
    slug: "funnels-2-filo",
    status: "archived",
    conversions: 8,
    visitors: 180,
    createdAt: "2026-11-10T08:00:00.000Z",
    updatedAt: "2026-12-01T12:00:00.000Z",
    steps: archivedSteps,
  });

  const integrationSeed = [
    ["i-1", "meta-pixel", "available", null],
    ["i-2", "adcombo", "available", null],
  ] as const;
  for (const [, key, status, connectedAt] of integrationSeed) {
    await database.db
      .insertInto("integrations")
      .values({
        id: randomUUID(),
        workspace_id: workspaceId,
        key,
        status,
        connected_at: connectedAt,
        scopes: [],
      })
      .execute();
  }

  await database.db
    .insertInto("audit_events")
    .values([
      {
        id: randomUUID(),
        workspace_id: workspaceId,
        actor_id: userId,
        action: "funnel.published",
        resource_type: "funnel",
        resource_id: funnelPublishedId,
        outcome: "allowed",
        metadata: { message: 'Publicaste "Funnels 10 - matcha"' },
        created_at: "2026-12-08T10:15:00.000Z",
      },
      {
        id: randomUUID(),
        workspace_id: workspaceId,
        actor_id: userId,
        action: "lead.created",
        resource_type: "funnel",
        resource_id: funnelDraftId,
        outcome: "allowed",
        metadata: { message: "Nuevo lead en Funnels 1 - matcha" },
        created_at: "2026-12-09T16:30:00.000Z",
      },
      {
        id: randomUUID(),
        workspace_id: workspaceId,
        actor_id: userId,
        action: "funnel.updated",
        resource_type: "funnel",
        resource_id: funnelDraftId,
        outcome: "allowed",
        metadata: { message: 'Editaste el paso "Captura de leads"' },
        created_at: "2026-12-07T12:00:00.000Z",
      },
    ])
    .execute();

  log?.info("Demo data seeded");
}
