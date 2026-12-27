export type ID = string;

export type FunnelStatus = "draft" | "published" | "archived";
export type ThemeId = "aurora" | "minimal" | "neon" | "editorial" | "product";
export type StepType = "landing" | "opt-in" | "sales" | "thank-you" | "checkout";
export type BlockType =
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

export type BlockPropItem = Record<string, string>;
export type BlockPropValue =
  | string
  | number
  | boolean
  | undefined
  | BlockPropItem[];
export type BlockProps = Record<string, BlockPropValue>;

export type StyleBackgroundType = "none" | "color" | "gradient" | "image";
export type StyleBorderStyle = "solid" | "dashed" | "dotted" | "none";
export type StyleShadow = "none" | "sm" | "md" | "lg" | "xl";
export type StyleAlign = "left" | "center" | "right";
export type StyleContentAlign = "start" | "center" | "end" | "stretch";
export type StyleTextTransform =
  | "none"
  | "uppercase"
  | "lowercase"
  | "capitalize";
export type StyleButtonVariant = "solid" | "outline" | "ghost" | "link";
export type StyleButtonSize = "sm" | "md" | "lg";

export interface BlockBackgroundStyle {
  type: StyleBackgroundType;
  color?: string;
  gradientFrom?: string;
  gradientTo?: string;
  gradientAngle?: number;
  image?: string;
}

export interface BlockBorderStyle {
  width?: number;
  style?: StyleBorderStyle;
  color?: string;
  radius?: number;
}

export interface BlockEffectsStyle {
  shadow?: StyleShadow;
  opacity?: number;
}

export interface BlockLayoutStyle {
  direction?: "horizontal" | "vertical";
  columns?: 2 | 3;
  gap?: number;
  align?: StyleContentAlign;
}

export interface BlockTextStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacing?: number;
  textTransform?: StyleTextTransform;
  color?: string;
  align?: StyleAlign;
}

export interface BlockMediaStyle {
  fit?: "cover" | "contain" | "fill";
  aspectRatio?: string;
  objectPosition?: string;
  overlay?: string;
  radius?: number;
}

export interface BlockButtonStyle {
  variant?: StyleButtonVariant;
  background?: string;
  textColor?: string;
  borderColor?: string;
  radius?: number;
  fullWidth?: boolean;
  shadow?: StyleShadow;
  size?: StyleButtonSize;
  align?: StyleAlign;
  paddingX?: number;
  paddingY?: number;
  icon?: string;
  hoverBackground?: string;
  hoverTextColor?: string;
  hoverScale?: number;
}

export interface ResponsiveTextStyle {
  fontSize?: number;
  align?: StyleAlign;
}

export interface ResponsivePaddingStyle {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface BlockResponsiveStyle {
  typography?: Record<string, ResponsiveTextStyle>;
  hidden?: boolean;
  padding?: ResponsivePaddingStyle;
  background?: BlockBackgroundStyle;
  border?: BlockBorderStyle;
  effects?: BlockEffectsStyle;
  layout?: BlockLayoutStyle;
  media?: BlockMediaStyle;
  button?: BlockButtonStyle;
}

export interface BlockAdvancedStyle {
  anchorId?: string;
  hiddenOn?: Array<"desktop" | "tablet" | "mobile">;
}

export interface BlockFormStyle {
  layout?: "stacked" | "inline";
  inputBackground?: string;
  inputBorderColor?: string;
  inputBorderRadius?: number;
  inputTextColor?: string;
  inputPlaceholderColor?: string;
  inputHeight?: number;
  labelColor?: string;
  successColor?: string;
  errorColor?: string;
}

export interface BlockStyle {
  background?: BlockBackgroundStyle;
  border?: BlockBorderStyle;
  effects?: BlockEffectsStyle;
  layout?: BlockLayoutStyle;
  typography?: Record<string, BlockTextStyle>;
  media?: BlockMediaStyle;
  button?: BlockButtonStyle;
  form?: BlockFormStyle;
  responsive?: {
    tablet?: BlockResponsiveStyle;
    mobile?: BlockResponsiveStyle;
  };
  advanced?: BlockAdvancedStyle;
}

export interface Block {
  id: ID;
  type: BlockType;
  variant?: string;
  order: number;
  props: BlockProps;
  style?: BlockStyle;
  children?: Block[];
}

export type FreeformPatchField =
  | "text"
  | "image"
  | "link"
  | "video"
  | "form"
  | "style"
  | "palette";
export type FreeformFieldKind = "text" | "image" | "link" | "video" | "form";

export interface FreeformPatch {
  nodeId: string;
  field: FreeformPatchField;
  value: unknown;
}

export interface FreeformField {
  key: string;
  nodeId: string;
  field: FreeformFieldKind;
  kind: FreeformFieldKind;
  label: string;
  value: string;
}

export interface FreeformBlock {
  id: string;
  type: string;
  label: string;
  anchorId?: string;
  fields: FreeformField[];
}

export interface FreeformPaletteColor {
  key: string;
  label: string;
  value: string;
  variable?: string;
  count?: number;
}

export interface FreeformManifest {
  meta: { title: string; description: string };
  palette?: FreeformPaletteColor[];
  blocks: FreeformBlock[];
}

export interface FreeformArtifact {
  id: string;
  html: string;
  css: string;
  js: string;
  manifest: FreeformManifest;
  patches: FreeformPatch[];
}

export interface FunnelStep {
  id: ID;
  funnelId: ID;
  type: StepType;
  name: string;
  slug?: string;
  isRoot?: boolean;
  order: number;
  themeId: ThemeId;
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
  renderMode?: "blocks" | "freeform";
  artifactId?: string;
  artifactPatches?: FreeformPatch[];
  freeform?: FreeformArtifact;
  blocks: Block[];
}

export interface Funnel {
  id: ID;
  workspaceId: ID;
  name: string;
  slug: string;
  status: FunnelStatus;
  siteId?: string;
  publicUrl?: string;
  stepIds: ID[];
  steps: FunnelStep[];
  domainId?: ID | null;
  themeId?: ID;
  metaPixelId?: string;
  conversions: number;
  visitors: number;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: ID;
  workspaceId: ID;
  name: string;
  email: string;
  role: "owner" | "admin" | "member";
  avatarUrl?: string;
}

export interface Workspace {
  id: ID;
  name: string;
  slug: string;
  plan: "free" | "pro" | "agency";
}

export interface AuthResponse {
  user: User;
  workspace: Workspace;
  csrfToken?: string;
}

export interface RegisterResponse {
  status: "verification_required";
  email: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export interface CsrfResponse {
  csrfToken: string;
}

export interface DashboardKpis {
  visitors: number;
  conversions: number;
  funnels: number;
  revenueCents: number;
}

export interface DashboardData {
  kpis: DashboardKpis;
  topFunnels: Array<{ id: ID; name: string; conversions: number }>;
  activity: Array<{ id: ID; message: string; at: string; type: "publish" | "edit" | "lead" }>;
}

export type DomainStatus = "pending" | "verifying" | "active" | "error";

export interface Domain {
  id: ID;
  workspaceId: ID;
  hostname: string;
  domainType?: "platform" | "custom";
  siteId?: string;
  status: DomainStatus;
  isPrimary: boolean;
  redirectApex?: boolean;
  redirectHostname?: string;
  verifiedAt?: string;
  createdAt: string;
  dnsRecords?: Array<{
    type: string;
    name: string;
    fqdn?: string;
    value: string;
    ttl?: number;
    note?: string;
  }>;
  verificationError?: string;
  verificationMessage?: string;
}

export type IntegrationStatus = "available" | "connecting" | "connected" | "error";
export type IntegrationCategory = "publicidad" | "cpa";

export interface AdcomboOfferRequest {
  label?: string;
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
}

export interface AdcomboOffer extends AdcomboOfferRequest {
  id: ID;
  label: string;
  offerId: number;
  countryCode: string;
  price: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdcomboConfigureRequest {
  apiKey?: string;
}

export interface MetaPixelRequest {
  label?: string;
  pixelId: string;
}

export interface MetaPixel extends MetaPixelRequest {
  id: ID;
  label: string;
  pixelId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdcomboOrderSummary {
  id: ID;
  funnelId: ID;
  stepId?: ID | null;
  offerId?: ID | null;
  offerLabel?: string | null;
  adcomboOfferId?: number | string | null;
  adcomboOrderId?: string | null;
  status: "created" | "duplicate" | "async_save" | "error";
  providerStatus?: string | null;
  isDouble: boolean;
  warnings: string[];
  errorCode?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdcomboStatusSyncRequest {
  orders?: string[];
  ts?: number;
  te?: number;
  currency?: string;
  extraArgs?: string[];
  withBuyoutStatus?: boolean;
}

export interface AdcomboStatusOrder {
  order_id: string | number;
  status?: string;
  price?: number;
  currency_code?: string;
  created?: string;
  offer_name?: string;
  country_code?: string;
  buyout_status?: string;
  [key: string]: unknown;
}

export interface Integration {
  id: ID;
  workspaceId: ID;
  key: string;
  name: string;
  description: string;
  category: IntegrationCategory;
  status: IntegrationStatus;
  connectedAt?: string;
  hasApiKey?: boolean;
  offers?: AdcomboOffer[];
  pixels?: MetaPixel[];
}

export interface ProfileSettings {
  name: string;
  email: string;
}

export interface WorkspaceSettings {
  name: string;
  slug: string;
  plan: Workspace["plan"];
  timezone: string;
  language: string;
}

export interface NotificationSettings {
  publications: boolean;
  errors: boolean;
  weeklyDigest: boolean;
}

export interface SessionInfo {
  id: ID;
  device: string;
  location: string;
  lastActive: string;
  current: boolean;
}

export interface SettingsData {
  profile: ProfileSettings;
  workspace: WorkspaceSettings;
  notifications: NotificationSettings;
  sessions: SessionInfo[];
}

export interface AiLandingBlock {
  type: BlockType;
  variant?: string;
  props: BlockProps;
  children?: AiLandingBlock[];
}

export interface AiSkill {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  icon?: string;
  tags: string[];
  selectable: boolean;
  required: boolean;
  version: number;
  sortOrder: number;
}

export interface AiSkillBundle {
  id: string;
  slug: string;
  name: string;
  description: string;
  badge?: string;
  recommended: boolean;
  skillIds: string[];
  sortOrder: number;
}

export interface AiSkillCatalog {
  skills: AiSkill[];
  bundles: AiSkillBundle[];
}

export interface AiLandingRequest {
  prompt: string;
  goal: "leads" | "ventas" | "registro";
  tone: "profesional" | "cercano" | "directo";
  themeId?: ThemeId;
  bundleId?: string;
  skillIds?: string[];
}

export interface AiLandingResponse {
  name: string;
  themeId: ThemeId;
  blocks: AiLandingBlock[];
  format?: "blocks" | "freeform";
  artifact?: FreeformArtifact;
  provider?: string;
  model?: string;
  skillsUsed?: Array<{ id: string; slug: string; name: string; version: number }>;
  plan?: Record<string, unknown> | null;
}

export type FunnelReferenceRole = "general" | "prelanding" | "landing" | "thank-you";

export interface FunnelReferenceInput {
  url: string;
  role: FunnelReferenceRole;
}

export interface ReferencePreviewImage {
  url: string;
  alt?: string;
}

export interface ReferencePreviewItem {
  ok: boolean;
  url: string;
  role: FunnelReferenceRole;
  error?: string;
  finalUrl?: string;
  title?: string;
  description?: string;
  siteName?: string;
  language?: string;
  product?: {
    name?: string;
    brand?: string;
    description?: string;
    price?: string;
    currency?: string;
    availability?: string;
  };
  headings?: string[];
  paragraphs?: string[];
  bullets?: string[];
  ctas?: string[];
  forms?: string[];
  faq?: Array<{ question: string; answer: string }>;
  images?: ReferencePreviewImage[];
  warnings?: string[];
}

export interface AiFunnelRequest {
  prompt: string;
  goal: "leads" | "ventas" | "registro";
  tone: "profesional" | "cercano" | "directo";
  themeId?: ThemeId;
  name?: string;
  bundleId?: string;
  skillIds?: string[];
  adcombo?: {
    integrationId: ID;
    offerId: ID;
    mode: "landing" | "prelanding";
  };
  metaPixelId?: string;
  references?: FunnelReferenceInput[];
}

export interface AiFunnelResponse {
  funnel: Funnel;
  provider?: string;
  model?: string;
  skillsUsed?: Array<{ id: string; slug: string; name: string; version: number }>;
  references?: Array<
    | {
        ok: true;
        url: string;
        role: FunnelReferenceRole;
        title: string;
        description: string;
        images: number;
        warnings: string[];
      }
    | { ok: false; url: string; role: FunnelReferenceRole; error: string }
  >;
  steps?: Array<{
    kind: "prelanding" | "landing" | "sales" | "thank-you";
    type: string;
    name: string;
    order: number;
    artifactId: string;
  }>;
}

export interface AiBlockRequest {
  type: BlockType;
  props: BlockProps;
}

export interface AiBlockResponse {
  props: BlockProps;
}

export interface FreeformBlockRequest {
  action: "insert" | "improve" | "duplicate" | "delete" | "move";
  artifactId: string;
  patches?: FreeformPatch[];
  blockId: string;
  position?: "before" | "after";
  direction?: "up" | "down";
  prompt?: string;
  bundleId?: string;
  skillIds?: string[];
}

export interface FreeformBlockResponse {
  artifact: FreeformArtifact;
  action: FreeformBlockRequest["action"];
  blockId: string | null;
}
