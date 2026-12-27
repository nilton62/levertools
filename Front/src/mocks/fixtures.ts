import type {
  AiSkillCatalog,
  Block,
  BlockType,
  DashboardData,
  Domain,
  Funnel,
  FunnelStep,
  Integration,
  SettingsData,
  User,
  Workspace,
} from "@/lib/api/types";

const now = "2026-12-10T10:00:00.000Z";

const block = (
  id: string,
  type: BlockType,
  order: number,
  props: Block["props"],
): Block => ({ id, type, order, props });

const step = (
  id: string,
  funnelId: string,
  type: FunnelStep["type"],
  name: string,
  order: number,
  blocks: Block[],
  themeId: FunnelStep["themeId"] = "aurora",
): FunnelStep => ({ id, funnelId, type, name, order, themeId, maxWidth: 1100, blocks });

const landingBlocks = (prefix: string): Block[] => [
  block(`${prefix}-b1`, "hero", 0, {
    kicker: "Matcha ceremonial",
    title: "Descubre el matcha que impulsa tu energía",
    subtitle: "Ceremonial, orgánico y directo a tu puerta.",
    cta: "Quiero mi matcha",
    url: "#",
  }),
  block(`${prefix}-b2`, "text", 1, {
    text: "Envío gratis en pedidos superiores a 30 €. Sin suscripciones, sin compromiso.",
  }),
  block(`${prefix}-b3`, "image", 2, {
    alt: "Matcha ceremonial en un bol",
    label: "Imagen del producto",
  }),
  {
    id: `${prefix}-b4`,
    type: "section",
    order: 3,
    props: { direction: "vertical" },
    children: [
      block(`${prefix}-b4-h`, "headline", 0, {
        title: "Matcha que se nota",
      }),
      {
        id: `${prefix}-b4-cols`,
        type: "columns",
        variant: "3",
        order: 1,
        props: { direction: "horizontal" },
        children: [
          block(`${prefix}-b4-c1`, "card", 0, {
            title: "Origen directo",
            text: "Hojas seleccionadas de Uji, Japón.",
            cta: "Ver origen",
            url: "#",
          }),
          block(`${prefix}-b4-c2`, "card", 1, {
            title: "Ritual simple",
            text: "Listo en menos de dos minutos.",
            cta: "Ver receta",
            url: "#",
          }),
          block(`${prefix}-b4-c3`, "card", 2, {
            title: "Energía estable",
            text: "Cafeína natural con L-teanina.",
            cta: "Saber más",
            url: "#",
          }),
        ],
      },
    ],
  },
  block(`${prefix}-b5`, "testimonial", 4, {
    quote: "El mejor matcha que he probado. Se nota la calidad.",
    author: "Lucía, cliente",
  }),
  block(`${prefix}-b6`, "faq", 5, {
    title: "Preguntas frecuentes",
    items: [
      { title: "¿Cuánto tarda el envío?", text: "Entre 24 y 48 horas en península." },
      { title: "¿Es ceremonial?", text: "Sí, grado ceremonial y orgánico." },
    ],
  }),
  block(`${prefix}-b7`, "cta", 6, {
    title: "Empieza tu ritual hoy",
    text: "Únete a la lista y recibe un 10 % en tu primer pedido.",
    cta: "Quiero mi 10 %",
    url: "#",
  }),
  block(`${prefix}-b8`, "footer", 7, {
    text: "© 2026 Matcha Levertools",
    links: [
      { label: "Privacidad", url: "#" },
      { label: "Términos", url: "#" },
    ],
  }),
];

const optInBlocks = (prefix: string): Block[] => [
  block(`${prefix}-b1`, "headline", 0, {
    title: "Recibe la guía de matcha",
  }),
  block(`${prefix}-b2`, "text", 1, {
    text: "7 recetas, tiempos de batido y cómo elegir tu matcha.",
  }),
  block(`${prefix}-b3`, "form", 2, {
    title: "Tus datos",
    buttonLabel: "Enviar guía",
    placeholder: "tu@email.com",
  }),
  block(`${prefix}-b4`, "button", 3, {
    label: "Enviar guía",
    url: "#",
  }),
];

const thankYouBlocks = (prefix: string): Block[] => [
  block(`${prefix}-b1`, "headline", 0, {
    title: "¡Listo!",
  }),
  block(`${prefix}-b2`, "text", 1, {
    text: "Revisa tu correo. Si no llega en unos minutos, revisa spam.",
  }),
  block(`${prefix}-b3`, "button", 2, {
    label: "Volver al inicio",
    url: "/",
  }),
];

export const workspace: Workspace = {
  id: "w-1",
  name: "Levertools",
  slug: "levertools",
  plan: "pro",
};

export const user: User = {
  id: "u-1",
  workspaceId: "w-1",
  name: "Ana Torres",
  email: "ana@levertools.test",
  role: "owner",
};

export const funnels: Funnel[] = [
  {
    id: "f-1",
    workspaceId: "w-1",
    name: "Funnels 1 - matcha",
    slug: "funnels-1-matcha",
    status: "draft",
    stepIds: ["f1-s1", "f1-s2", "f1-s3"],
    steps: [
      step("f1-s1", "f-1", "landing", "Landing", 0, landingBlocks("f1-s1")),
      step("f1-s2", "f-1", "opt-in", "Captura de leads", 1, optInBlocks("f1-s2")),
      step("f1-s3", "f-1", "thank-you", "Gracias", 2, thankYouBlocks("f1-s3")),
    ],
    conversions: 20,
    visitors: 740,
    createdAt: "2026-11-28T09:00:00.000Z",
    updatedAt: "2026-12-09T16:30:00.000Z",
  },
  {
    id: "f-2",
    workspaceId: "w-1",
    name: "Funnels 10 - matcha",
    slug: "funnels-10-matcha",
    status: "published",
    stepIds: ["f2-s1", "f2-s2"],
    steps: [
      step("f2-s1", "f-2", "landing", "Landing", 0, landingBlocks("f2-s1"), "minimal"),
      step("f2-s2", "f-2", "thank-you", "Gracias", 1, thankYouBlocks("f2-s2"), "minimal"),
    ],
    conversions: 10,
    visitors: 320,
    createdAt: "2026-11-20T11:00:00.000Z",
    updatedAt: "2026-12-08T10:15:00.000Z",
  },
  {
    id: "f-3",
    workspaceId: "w-1",
    name: "Funnels 2 - filo",
    slug: "funnels-2-filo",
    status: "archived",
    stepIds: ["f3-s1"],
    steps: [
      step("f3-s1", "f-3", "landing", "Landing", 0, landingBlocks("f3-s1"), "neon"),
    ],
    conversions: 8,
    visitors: 180,
    createdAt: "2026-11-10T08:00:00.000Z",
    updatedAt: "2026-12-01T12:00:00.000Z",
  },
];

export const domains: Domain[] = [
  {
    id: "d-1",
    workspaceId: "w-1",
    hostname: "app.levertools.com",
    status: "active",
    isPrimary: true,
    verifiedAt: "2026-11-02T09:00:00.000Z",
    createdAt: "2026-11-01T09:00:00.000Z",
  },
  {
    id: "d-2",
    workspaceId: "w-1",
    hostname: "go.cliente.com",
    status: "pending",
    isPrimary: false,
    createdAt: "2026-12-05T09:00:00.000Z",
  },
  {
    id: "d-3",
    workspaceId: "w-1",
    hostname: "checkout.cliente.com",
    status: "error",
    isPrimary: false,
    createdAt: "2026-12-06T09:00:00.000Z",
  },
];

export const integrations: Integration[] = [
  {
    id: "i-1",
    workspaceId: "w-1",
    key: "meta-pixel",
    name: "Facebook Meta",
    description: "Conecta Facebook Pixel, Conversions API y campañas de Meta para medir y optimizar conversiones.",
    category: "publicidad",
    status: "available",
  },
  {
    id: "i-2",
    workspaceId: "w-1",
    key: "adcombo",
    name: "Adcombo",
    description: "Red CPA para conectar ofertas, afiliados y conversiones de Adcombo con tus funnels.",
    category: "cpa",
    status: "available",
  },
];

export const settings: SettingsData = {
  profile: {
    name: user.name,
    email: user.email,
  },
  workspace: {
    name: workspace.name,
    slug: workspace.slug,
    plan: workspace.plan,
    timezone: "Europe/Madrid",
    language: "es",
  },
  notifications: {
    publications: true,
    errors: true,
    weeklyDigest: false,
  },
  sessions: [
    {
      id: "sess-1",
      device: "Chrome en Windows",
      location: "Madrid, ES",
      lastActive: now,
      current: true,
    },
    {
      id: "sess-2",
      device: "Safari en iPhone",
      location: "Madrid, ES",
      lastActive: "2026-12-09T18:20:00.000Z",
      current: false,
    },
  ],
};

export const activity = [
  {
    id: "a-1",
    message: 'Publicaste "Funnels 10 - matcha"',
    at: "2026-12-08T10:15:00.000Z",
    type: "publish" as const,
  },
  {
    id: "a-2",
    message: "Nuevo lead en Funnels 1 - matcha",
    at: "2026-12-09T16:30:00.000Z",
    type: "lead" as const,
  },
  {
    id: "a-3",
    message: 'Editaste el paso "Captura de leads"',
    at: "2026-12-07T12:00:00.000Z",
    type: "edit" as const,
  },
];

export function buildDashboard(): DashboardData {
  return {
    kpis: {
      visitors: funnels.reduce((sum, f) => sum + f.visitors, 0),
      conversions: funnels.reduce((sum, f) => sum + f.conversions, 0),
      funnels: funnels.length,
      revenueCents: 248_000,
    },
    topFunnels: [...funnels]
      .sort((a, b) => b.conversions - a.conversions)
      .slice(0, 5)
      .map((f) => ({ id: f.id, name: f.name, conversions: f.conversions })),
    activity,
  };
}


export const skillCatalog: AiSkillCatalog = {
  skills: [
    {
      id: "landing-art-direction",
      slug: "landing-art-direction",
      name: "Direcci?n de arte",
      description: "Define una direcci?n visual ?nica, impactante y coherente con la oferta.",
      category: "art-direction",
      icon: "Palette",
      tags: ["premium", "editorial", "bold"],
      selectable: true,
      required: false,
      version: 1,
      sortOrder: 10,
    },
    {
      id: "sales-landing-copywriting",
      slug: "sales-landing-copywriting",
      name: "Copy de venta",
      description: "Escribe copy de conversi?n en espa?ol: oferta, dolor, promesa, prueba y CTA.",
      category: "copywriting",
      icon: "PenLine",
      tags: ["copy", "conversion", "es"],
      selectable: true,
      required: false,
      version: 1,
      sortOrder: 20,
    },
    {
      id: "funnel-landing-structure",
      slug: "funnel-landing-structure",
      name: "Estructura de funnel",
      description: "Ordena las secciones como un argumento de venta para cada paso del funnel.",
      category: "structure",
      icon: "LayoutTemplate",
      tags: ["funnel", "conversion", "structure"],
      selectable: true,
      required: false,
      version: 1,
      sortOrder: 30,
    },
    {
      id: "taste-frontend",
      slug: "taste-frontend",
      name: "Taste Frontend",
      description: "Direcci?n de arte anti-plantilla: composici?n con car?cter, jerarqu?a clara y ritmo visual.",
      category: "art-direction",
      icon: "Sparkles",
      tags: ["taste", "art-direction", "frontend"],
      selectable: true,
      required: false,
      version: 1,
      sortOrder: 40,
    },
    {
      id: "impeccable-design",
      slug: "impeccable-design",
      name: "Impeccable Craft",
      description: "Pulido visual y UX: tipograf?a, contraste, espaciado, color, estados y accesibilidad.",
      category: "design-quality",
      icon: "Gem",
      tags: ["impeccable", "craft", "ux"],
      selectable: true,
      required: false,
      version: 1,
      sortOrder: 50,
    },
    {
      id: "emil-design-eng",
      slug: "emil-design-eng",
      name: "Design Engineering (Emil)",
      description: "Motion e interacci?n con criterio: easing, tiempos, estados y rendimiento.",
      category: "motion",
      icon: "Zap",
      tags: ["emil", "motion", "interaction"],
      selectable: true,
      required: false,
      version: 1,
      sortOrder: 60,
    },
    {
      id: "iconography-system",
      slug: "iconography-system",
      name: "Iconograf?a SVG propia",
      description: "Dise?a iconos SVG inline originales y coherentes para la marca, sin librer?as fijas ni emojis.",
      category: "icons",
      icon: "Shapes",
      tags: ["icons", "svg", "custom"],
      selectable: true,
      required: false,
      version: 1,
      sortOrder: 70,
    },
    {
      id: "freeform-landing-contract",
      slug: "freeform-landing-contract",
      name: "Contrato HTML libre",
      description: "Genera HTML/CSS/JS anotado y editable por el builder.",
      category: "builder",
      icon: "Code2",
      tags: ["freeform", "html", "schema"],
      selectable: false,
      required: false,
      version: 1,
      sortOrder: 80,
    },
    {
      id: "lever-landing-composition",
      slug: "lever-landing-composition",
      name: "Composici?n Levertools",
      description: "Traduce la propuesta a bloques y estilos v?lidos del builder.",
      category: "builder",
      icon: "Blocks",
      tags: ["schema", "builder"],
      selectable: false,
      required: true,
      version: 1,
      sortOrder: 90,
    },
    {
      id: "landing-conversion-audit",
      slug: "landing-conversion-audit",
      name: "Auditor?a de conversi?n",
      description: "Revisa CTA, prueba, jerarqu?a, mobile, accesibilidad y anti-plantilla.",
      category: "quality",
      icon: "ShieldCheck",
      tags: ["audit", "conversion"],
      selectable: false,
      required: true,
      version: 1,
      sortOrder: 100,
    },
  ],
  bundles: [
    {
      id: "craft-premium",
      slug: "craft-premium",
      name: "Craft premium",
      description: "Taste + Impeccable + Emil + Iconograf?a propia: direcci?n de arte, pulido UX, motion e iconos originales.",
      badge: "Nuevo",
      recommended: false,
      skillIds: ["taste-frontend", "impeccable-design", "emil-design-eng", "iconography-system"],
      sortOrder: 5,
    },
    {
      id: "high-conversion",
      slug: "high-conversion",
      name: "Alta conversi?n",
      description: "Direcci?n de arte + copy de venta + estructura de funnel.",
      badge: "Recomendado",
      recommended: true,
      skillIds: ["landing-art-direction", "sales-landing-copywriting", "funnel-landing-structure"],
      sortOrder: 10,
    },
    {
      id: "editorial-premium",
      slug: "editorial-premium",
      name: "Editorial premium",
      description: "Narrativa visual y copy con autoridad.",
      recommended: false,
      skillIds: ["landing-art-direction", "sales-landing-copywriting"],
      sortOrder: 20,
    },
    {
      id: "lead-magnet",
      slug: "lead-magnet",
      name: "Lead magnet / opt-in",
      description: "Copy directo y estructura para captar leads.",
      recommended: false,
      skillIds: ["sales-landing-copywriting", "funnel-landing-structure"],
      sortOrder: 30,
    },
  ],
};

export function resetMockDb() {
  // No-op placeholder for tests.
}
