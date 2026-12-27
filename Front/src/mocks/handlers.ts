import { delay, http, HttpResponse } from "msw";

import type {
  AiBlockRequest,
  AiBlockResponse,
  AiLandingRequest,
  AiLandingResponse,
  Block,
  BlockType,
  Funnel,
  FunnelStep,
  ThemeId,
} from "@/lib/api/types";
import {
  activity,
  buildDashboard,
  domains,
  funnels,
  integrations,
  settings,
  skillCatalog,
  user,
  workspace,
} from "./fixtures";

const base = "/api";

let counter = 100;
const nextId = (prefix: string) => `${prefix}-${++counter}`;
const now = () => new Date().toISOString();

function makeBlock(type: BlockType, props: Block["props"], order: number): Block {
  return { id: nextId("b"), type, order, props };
}

function makeStep(
  funnelId: string,
  type: FunnelStep["type"],
  name: string,
  order: number,
  blocks: Block[],
  themeId: ThemeId = "aurora",
): FunnelStep {
  return {
    id: nextId("s"),
    funnelId,
    type,
    name,
    order,
    themeId,
    maxWidth: 1100,
    blocks,
  };
}

function makeFunnel(name: string, method: "blank" | "template" | "ai"): Funnel {
  const id = nextId("f");
  const baseBlocks = [
    makeBlock("hero", {
      title: name,
      subtitle: "Una landing para tu próxima campaña.",
      cta: "Empezar",
    }, 0),
    makeBlock("text", { text: "Edita este bloque o pide una propuesta a la IA." }, 1),
    makeBlock("button", { label: "Empezar", url: "#" }, 2),
  ];

  const steps: FunnelStep[] = [
    makeStep(id, "landing", "Landing", 0, baseBlocks),
  ];

  if (method !== "blank") {
    steps.push(
      makeStep(id, "opt-in", "Captura de leads", 1, [
        makeBlock("headline", { title: "Recibe novedades" }, 0),
        makeBlock("text", { text: "Déjanos tu email y te escribimos." }, 1),
        makeBlock("form", { title: "Tus datos", buttonLabel: "Enviar", placeholder: "tu@email.com" }, 2),
      ]),
      makeStep(id, "thank-you", "Gracias", 2, [
        makeBlock("headline", { title: "¡Gracias!" }, 0),
        makeBlock("text", { text: "Revisa tu correo para continuar." }, 1),
      ]),
    );
  }

  if (method === "ai") {
    steps.splice(2, 0,
      makeStep(id, "sales", "Oferta", 2, [
        makeBlock("headline", { title: "Una oferta pensada para ti" }, 0),
        makeBlock("text", { text: "Explica el valor, la prueba y el precio." }, 1),
        makeBlock("pricing", { title: "Plan Pro", price: "29 €/mes" }, 2),
        makeBlock("button", { label: "Quiero este plan", url: "#" }, 3),
      ]),
    );
    steps.forEach((s, i) => { s.order = i; });
  }

  return {
    id,
    workspaceId: workspace.id,
    name,
    slug: name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
    status: "draft",
    stepIds: steps.map((s) => s.id),
    steps,
    conversions: 0,
    visitors: 0,
    createdAt: now(),
    updatedAt: now(),
  };
}

function headlineFor(input: AiLandingRequest) {
  const prompt = input.prompt.toLowerCase();
  if (prompt.includes("matcha")) return "El matcha que despierta tu energía";
  if (prompt.includes("curso")) return "Aprende a tu ritmo, desde cero";
  if (input.goal === "ventas") return "Vende más con una landing que convierte";
  if (input.goal === "registro") return "Empieza gratis en menos de un minuto";
  return "Convierte tu idea en una landing que vende";
}

function landingFor(input: AiLandingRequest): AiLandingResponse {
  const title = headlineFor(input);
  const toneLabel =
    input.tone === "cercano"
      ? "Te acompañamos paso a paso."
      : input.tone === "directo"
        ? "Sin rodeos: empieza hoy."
        : "Una experiencia pensada para convertir.";

  const themeId: ThemeId =
    input.themeId ??
    (input.goal === "ventas" ? "product" : input.tone === "directo" ? "neon" : "aurora");

  const blocks: AiLandingResponse["blocks"] = [
    {
      type: "hero",
      variant: "centered",
      props: {
        kicker: input.goal === "ventas" ? "Oferta de lanzamiento" : "Acceso anticipado",
        title,
        subtitle: toneLabel,
        cta: input.goal === "ventas" ? "Quiero comprar" : "Quiero empezar",
        url: "#",
        secondaryCta: "Ver cómo funciona",
        secondaryUrl: "#",
      },
    },
    {
      type: "logo-cloud",
      props: {
        items: [
          { name: "ACME" },
          { name: "North" },
          { name: "Matcha" },
          { name: "Studio" },
        ],
      },
    },
    {
      type: "section",
      props: { direction: "vertical" },
      children: [
        {
          type: "headline",
          props: { title: "Todo lo que necesitas para lanzar" },
        },
        {
          type: "columns",
          variant: "3",
          props: { direction: "horizontal" },
          children: [
            {
              type: "card",
              props: {
                title: "Diseño listo",
                text: "Una landing pensada para convertir.",
                cta: "Ver más",
                url: "#",
              },
            },
            {
              type: "card",
              props: {
                title: "Editable",
                text: "Cambia textos, orden y estilos.",
                cta: "Ver más",
                url: "#",
              },
            },
            {
              type: "card",
              props: {
                title: "Publicable",
                text: "Exporta HTML, CSS y JS estático.",
                cta: "Ver más",
                url: "#",
              },
            },
          ],
        },
      ],
    },
    {
      type: "testimonial",
      props: {
        quote: "Lancé mi primera campaña en una tarde y sin tocar código.",
        author: "Cliente de Levertools",
      },
    },
  ];

  if (input.goal === "ventas") {
    blocks.push({
      type: "pricing",
      props: {
        eyebrow: "Oferta",
        title: "Plan Pro",
        price: "29 €/mes",
        note: "Cancela cuando quieras.",
        cta: "Elegir plan",
        url: "#",
      },
    });
  } else {
    blocks.push({
      type: "form",
      props: {
        title: "Recibe la guía",
        text: "Déjanos tu email y te enviamos el siguiente paso.",
        placeholder: "tu@email.com",
        buttonLabel: "Enviar",
        successMessage: "¡Listo! Revisa tu correo.",
      },
    });
  }

  blocks.push(
    {
      type: "faq",
      props: {
        title: "Preguntas frecuentes",
        items: [
          { title: "¿Necesito saber diseño?", text: "No. La IA propone y tú ajustas." },
          { title: "¿Puedo editar después?", text: "Sí, todo el contenido es editable." },
          { title: "¿Cómo publico?", text: "Exporta el HTML o publica cuando conectes el backend." },
        ],
      },
    },
    {
      type: "cta",
      props: {
        title: "Empieza hoy",
        text: "Crea tu landing y publícala en minutos.",
        cta: "Crear mi landing",
        url: "#",
      },
    },
    {
      type: "footer",
      props: {
        text: "© 2026 Levertools",
        links: [
          { label: "Privacidad", url: "#" },
          { label: "Términos", url: "#" },
        ],
      },
    },
  );

  return { name: title, themeId, blocks };
}

function improveBlock(input: AiBlockRequest): AiBlockResponse {
  switch (input.type) {
    case "hero":
      return {
        props: {
          ...input.props,
          kicker: "Diseño que convierte",
          title: "Tu idea merece una landing a la altura",
          subtitle: "Mensaje claro, diseño cuidado y una acción evidente.",
          cta: "Quiero empezar",
          url: "#",
        },
      };
    case "section":
      return {
        props: {
          ...input.props,
          title: "Menos fricción, más resultados",
          text: "Explica el valor en una idea clara y deja que el diseño haga el resto.",
        },
      };
    case "columns":
    case "feature-grid":
      return {
        props: {
          ...input.props,
          title: "Todo lo que necesitas para lanzar",
          items: [
            { title: "Claridad", text: "Un mensaje que se entiende en segundos." },
            { title: "Diseño", text: "Una estética moderna y profesional." },
            { title: "Acción", text: "Un CTA visible en cada paso." },
          ],
        },
      };
    case "image":
      return {
        props: {
          ...input.props,
          label: "Imagen principal",
          alt: "Composición visual de la landing",
        },
      };
    case "video":
      return {
        props: {
          ...input.props,
          title: "Video de presentación",
        },
      };
    case "cta":
      return {
        props: {
          ...input.props,
          title: "Empieza hoy",
          text: "Publica tu landing y empieza a recibir leads.",
          cta: "Crear mi landing",
          url: "#",
        },
      };
    case "card":
      return {
        props: {
          ...input.props,
          title: "Una card que explica el valor",
          text: "Contenido breve, directo y con una acción clara.",
          cta: "Ver más",
          url: "#",
        },
      };
    case "modal":
      return {
        props: {
          ...input.props,
          label: "Abrir modal",
          title: "Más información",
          text: "Cuenta el detalle importante sin recargar la página.",
          cta: "Quiero saber más",
          url: "#",
        },
      };
    default:
      return { props: input.props };
  }
}

function landingMockResponse(body: AiLandingRequest) {
  const required = skillCatalog.skills.filter((skill) => skill.required).map((skill) => skill.slug);
  const bundle = body.bundleId
    ? skillCatalog.bundles.find((item) => item.slug === body.bundleId)
    : undefined;
  const auto = !body.bundleId && !body.skillIds?.length
    ? skillCatalog.bundles.find((item) => item.recommended)?.skillIds ?? []
    : [];
  const requested = new Set([
    ...required,
    ...(bundle?.skillIds ?? []),
    ...(body.skillIds ?? []),
    ...auto,
  ]);
  const skillsUsed = skillCatalog.skills
    .filter((skill) => requested.has(skill.slug))
    .map((skill) => ({ id: skill.id, slug: skill.slug, name: skill.name, version: skill.version }));
  const landing = landingFor(body);
  return {
    ...landing,
    provider: "mock",
    model: "mock",
    skillsUsed,
    plan: { direction: "mock", headline: landing.name },
  };
}

export const handlers = [
  http.post(`${base}/auth/login`, async ({ request }) => {
    await delay(350);
    const body = (await request.json()) as { email?: string; password?: string };
    if (
      body.email?.toLowerCase() === "ana@levertools.test" &&
      body.password === "lever12345678"
    ) {
      return HttpResponse.json({ user, workspace });
    }
    return HttpResponse.json(
      { message: "Credenciales inválidas" },
      { status: 401 },
    );
  }),

  http.post(`${base}/auth/register`, async ({ request }) => {
    await delay(400);
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
    };
    if (!body.name || !body.email || !body.password) {
      return HttpResponse.json(
        { message: "Faltan datos para crear la cuenta" },
        { status: 422 },
      );
    }
    return HttpResponse.json(
      {
        status: "verification_required",
        email: body.email.toLowerCase(),
        expiresInSeconds: 600,
        resendAfterSeconds: 60,
      },
      { status: 202 },
    );
  }),

  http.post(`${base}/auth/verify-email`, async ({ request }) => {
    await delay(300);
    const body = (await request.json()) as { email?: string; code?: string };
    if (body.code !== "123456") {
      return HttpResponse.json(
        { message: "El código no es válido o ha caducado", code: "invalid_verification_code" },
        { status: 400 },
      );
    }
    return HttpResponse.json({
      user: { ...user, email: body.email ?? user.email },
      workspace,
    });
  }),

  http.post(`${base}/auth/verify-email/resend`, async () => {
    await delay(250);
    return HttpResponse.json(
      {
        message:
          "Si el correo está registrado y pendiente de verificación, enviaremos un nuevo código.",
      },
      { status: 202 },
    );
  }),

  http.post(`${base}/auth/forgot-password`, async () => {
    await delay(300);
    return HttpResponse.json(
      { message: "Si el correo existe, te enviaremos un código para restablecer tu contraseña." },
      { status: 202 },
    );
  }),

  http.post(`${base}/auth/reset-password`, async ({ request }) => {
    await delay(300);
    const body = (await request.json()) as { email?: string; code?: string; password?: string };
    if (!body.email || body.code !== "123456" || !body.password) {
      return HttpResponse.json(
        { message: "El código no es válido o ha caducado", code: "invalid_reset_code" },
        { status: 400 },
      );
    }
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${base}/dashboard`, async () => {
    await delay(300);
    return HttpResponse.json(buildDashboard());
  }),

  http.get(`${base}/funnels`, async () => {
    await delay(250);
    return HttpResponse.json(funnels);
  }),

  http.get(`${base}/funnels/:id`, async ({ params }) => {
    await delay(200);
    const funnel = funnels.find((item) => item.id === params.id);
    if (!funnel) {
      return HttpResponse.json({ message: "Funnel no encontrado" }, { status: 404 });
    }
    return HttpResponse.json(funnel);
  }),

  http.post(`${base}/funnels`, async ({ request }) => {
    await delay(350);
    const body = (await request.json()) as {
      name?: string;
      method?: "blank" | "template" | "ai";
    };
    const funnel = makeFunnel(
      body.name?.trim() || "Nuevo funnel",
      body.method ?? "blank",
    );
    funnels.unshift(funnel);
    return HttpResponse.json(funnel, { status: 201 });
  }),

  http.patch(`${base}/funnels/:id`, async ({ params, request }) => {
    await delay(250);
    const index = funnels.findIndex((item) => item.id === params.id);
    if (index < 0) {
      return HttpResponse.json({ message: "Funnel no encontrado" }, { status: 404 });
    }
    const body = (await request.json()) as Partial<Funnel>;
    const current = funnels[index];
    const next: Funnel = {
      ...current,
      ...body,
      stepIds: (body.steps ?? current.steps).map((s) => s.id),
      updatedAt: now(),
    };
    funnels[index] = next;
    return HttpResponse.json(next);
  }),

  http.delete(`${base}/funnels/:id`, async ({ params }) => {
    await delay(250);
    const index = funnels.findIndex((item) => item.id === params.id);
    if (index >= 0) funnels.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(`${base}/funnels/:id/duplicate`, async ({ params }) => {
    await delay(300);
    const source = funnels.find((item) => item.id === params.id);
    if (!source) {
      return HttpResponse.json({ message: "Funnel no encontrado" }, { status: 404 });
    }
    const clone = structuredClone(source);
    clone.id = nextId("f");
    clone.name = `${source.name} (copia)`;
    clone.slug = `${source.slug}-copia`;
    clone.status = "draft";
    clone.conversions = 0;
    clone.visitors = 0;
    clone.createdAt = now();
    clone.updatedAt = now();
    clone.steps = clone.steps.map((s) => ({
      ...s,
      id: nextId("s"),
      funnelId: clone.id,
      blocks: s.blocks.map((b) => ({ ...b, id: nextId("b") })),
    }));
    clone.stepIds = clone.steps.map((s) => s.id);
    funnels.unshift(clone);
    return HttpResponse.json(clone, { status: 201 });
  }),

  http.post(`${base}/funnels/:id/publish`, async ({ params }) => {
    await delay(500);
    const index = funnels.findIndex((item) => item.id === params.id);
    if (index < 0) {
      return HttpResponse.json({ message: "Funnel no encontrado" }, { status: 404 });
    }
    funnels[index] = {
      ...funnels[index],
      status: "published",
      updatedAt: now(),
    };
    activity.unshift({
      id: nextId("a"),
      message: `Publicaste "${funnels[index].name}"`,
      at: now(),
      type: "publish",
    });
    return HttpResponse.json(funnels[index]);
  }),

  http.get(`${base}/domains`, async () => {
    await delay(200);
    return HttpResponse.json(domains);
  }),

  http.post(`${base}/domains`, async ({ request }) => {
    await delay(300);
    const body = (await request.json()) as { hostname?: string };
    const hostname = body.hostname?.trim().toLowerCase();
    if (!hostname || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(hostname)) {
      return HttpResponse.json(
        { message: "El dominio no tiene un formato válido" },
        { status: 422 },
      );
    }
    const domain = {
      id: nextId("d"),
      workspaceId: workspace.id,
      hostname,
      status: "pending" as const,
      isPrimary: false,
      createdAt: now(),
    };
    domains.unshift(domain);
    return HttpResponse.json(domain, { status: 201 });
  }),

  http.post(`${base}/domains/:id/verify`, async ({ params }) => {
    await delay(900);
    const domain = domains.find((item) => item.id === params.id);
    if (!domain) {
      return HttpResponse.json({ message: "Dominio no encontrado" }, { status: 404 });
    }
    domain.status = domain.hostname.includes("error") ? "error" : "active";
    domain.verifiedAt = domain.status === "active" ? now() : undefined;
    return HttpResponse.json(domain);
  }),

  http.patch(`${base}/domains/:id/primary`, async ({ params }) => {
    await delay(200);
    const domain = domains.find((item) => item.id === params.id);
    if (!domain) {
      return HttpResponse.json({ message: "Dominio no encontrado" }, { status: 404 });
    }
    domains.forEach((item) => { item.isPrimary = false; });
    domain.isPrimary = true;
    return HttpResponse.json(domain);
  }),

  http.delete(`${base}/domains/:id`, async ({ params }) => {
    await delay(250);
    const index = domains.findIndex((item) => item.id === params.id);
    if (index >= 0) domains.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${base}/integrations`, async () => {
    await delay(200);
    return HttpResponse.json(integrations);
  }),

  http.post(`${base}/integrations/:id/connect`, async ({ params }) => {
    await delay(700);
    const integration = integrations.find((item) => item.id === params.id);
    if (!integration) {
      return HttpResponse.json({ message: "Integración no encontrada" }, { status: 404 });
    }
    integration.status = "connected";
    integration.connectedAt = now();
    return HttpResponse.json(integration);
  }),

  http.post(`${base}/integrations/:id/disconnect`, async ({ params }) => {
    await delay(300);
    const integration = integrations.find((item) => item.id === params.id);
    if (!integration) {
      return HttpResponse.json({ message: "Integración no encontrada" }, { status: 404 });
    }
    integration.status = "available";
    integration.connectedAt = undefined;
    return HttpResponse.json(integration);
  }),

  http.get(`${base}/settings`, async () => {
    await delay(200);
    return HttpResponse.json(settings);
  }),

  http.patch(`${base}/settings/profile`, async ({ request }) => {
    await delay(250);
    const body = (await request.json()) as Partial<typeof settings.profile>;
    settings.profile = { ...settings.profile, ...body };
    return HttpResponse.json(settings);
  }),

  http.patch(`${base}/settings/workspace`, async ({ request }) => {
    await delay(250);
    const body = (await request.json()) as Partial<typeof settings.workspace>;
    settings.workspace = { ...settings.workspace, ...body };
    return HttpResponse.json(settings);
  }),

  http.patch(`${base}/settings/notifications`, async ({ request }) => {
    await delay(250);
    const body = (await request.json()) as Partial<typeof settings.notifications>;
    settings.notifications = { ...settings.notifications, ...body };
    return HttpResponse.json(settings);
  }),

  http.get(`${base}/ai/skills`, async () => {
    await delay(120);
    return HttpResponse.json(skillCatalog);
  }),

  http.post(`${base}/ai/landing`, async ({ request }) => {
    await delay(1200);
    const body = (await request.json()) as AiLandingRequest;
    return HttpResponse.json(landingMockResponse(body));
  }),

  http.post(`${base}/ai/landing/deepseek`, async ({ request }) => {
    await delay(1200);
    const body = (await request.json()) as AiLandingRequest;
    return HttpResponse.json(landingMockResponse(body));
  }),

  http.post(`${base}/ai/block`, async ({ request }) => {
    await delay(700);
    const body = (await request.json()) as AiBlockRequest;
    return HttpResponse.json(improveBlock(body));
  }),
];
