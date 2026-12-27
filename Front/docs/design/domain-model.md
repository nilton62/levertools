# Modelo de dominio

Contrato de datos compartido entre la interfaz y el backend. Los tipos de `src/lib/api/types.ts` y el contrato de `../Backend/docs/requirements/02-api-contract.md` deben mantenerse alineados.

## Entidades

```ts
type ID = string;

interface Workspace {
  id: ID;
  name: string;
  slug: string;
  plan: "free" | "pro" | "agency";
}

interface User {
  id: ID;
  workspaceId: ID;
  name: string;
  email: string;
  role: "owner" | "admin" | "member";
  avatarUrl?: string;
}

interface Funnel {
  id: ID;
  workspaceId: ID;
  name: string;
  slug: string;
  status: "draft" | "published" | "archived";
  stepIds: ID[];
  domainId?: ID;
  themeId?: ID;
  createdAt: string;
  updatedAt: string;
}

type StepType = "landing" | "opt-in" | "sales" | "thank-you" | "checkout";

interface FunnelStep {
  id: ID;
  funnelId: ID;
  type: StepType;
  name: string;
  order: number;
  themeId: "aurora" | "minimal" | "neon" | "editorial" | "product";
  maxWidth?: number;
  fontFamily?: string;
  tokens?: {
    primary?: string;
    accent?: string;
    bg?: string;
    text?: string;
    surface?: string;
    radius?: string;
  };
  blocks: Block[];
}

type BlockType =
  | "hero"
  | "section"
  | "columns"
  | "feature-grid"
  | "headline"
  | "text"
  | "link"
  | "image"
  | "video"
  | "button"
  | "modal"
  | "card"
  | "form"
  | "testimonial"
  | "logo-cloud"
  | "pricing"
  | "faq"
  | "countdown"
  | "cta"
  | "footer";

interface Block {
  id: ID;
  type: BlockType;
  variant?: string;
  order: number;
  props: Record<string, unknown>;
  style?: BlockStyle;
  children?: Block[];
}

interface Domain {
  id: ID;
  workspaceId: ID;
  hostname: string;
  status: "pending" | "verifying" | "active" | "error";
  isPrimary: boolean;
  verifiedAt?: string;
}

interface Integration {
  id: ID;
  workspaceId: ID;
  key: "meta-pixel" | "adcombo";
  name: string;
  category: "publicidad" | "cpa";
  status: "available" | "connected" | "error";
  connectedAt?: string;
  hasApiKey?: boolean;
  offers?: AdcomboOffer[];
  pixels?: MetaPixel[];
}

interface MetaPixel {
  id: ID;
  label: string;
  pixelId: string;
  createdAt: string;
  updatedAt: string;
}

interface AdcomboOffer {
  id: ID;
  label: string;
  offerId: number;
  countryCode: string;
  price: number;
  currency?: string;
  variantId?: string;
  shipmentPrice?: number;
  policyUrl?: string;
  subacc?: string;
  subacc2?: string;
  subacc3?: string;
  subacc4?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  createdAt: string;
  updatedAt: string;
}
```

## IA

```ts
interface AiGeneration {
  id: ID;
  funnelId?: ID;
  prompt: string;
  status: "idle" | "generating" | "proposal" | "applied" | "error";
  proposal?: {
    name: string;
    steps: Array<{
      type: StepType;
      name: string;
      blocks: Array<{ type: BlockType; props: Record<string, unknown> }>;
    }>;
  };
  error?: string;
  createdAt: string;
}
```

## Relaciones

```text
Workspace 1─* User
Workspace 1─* Funnel
Workspace 1─* Domain
Workspace 1─* Integration
Funnel 1─* FunnelStep
FunnelStep 1─* Block
Funnel 0..1─1 Domain
Funnel 1─* AiGeneration
```

## Reglas

- Un funnel pertenece a un workspace.
- Un dominio activo puede ser principal de un workspace.
- Un paso tiene un tipo y un orden.
- Un bloque pertenece a un paso y tiene un orden.
- La propuesta IA no modifica el funnel hasta que el usuario aplica.
- Los estados de UI (`loading`, `empty`, `error`) no se guardan en el dominio.

## Fixtures mínimas

- 1 workspace.
- 1 usuario owner.
- 3 funnels: draft, published, archived.
- 1 funnel con 3 pasos y varios bloques.
- 2 dominios: active/primary y pending.
- 6 integraciones: 2 connected, 4 available.
- 1 propuesta IA de ejemplo.

## Contrato futuro

Cuando exista backend, las rutas deben devolver estos tipos. El frontend no debe cambiar su modelo por detalles del API; usa adaptadores en `src/lib/api/`.
