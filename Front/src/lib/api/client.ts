import type {
  AdcomboConfigureRequest,
  AdcomboOffer,
  AdcomboOfferRequest,
  AdcomboOrderSummary,
  AdcomboStatusOrder,
  AdcomboStatusSyncRequest,
  AiBlockRequest,
  AiBlockResponse,
  AiFunnelRequest,
  AiFunnelResponse,
  AiLandingRequest,
  AiLandingResponse,
  AiSkillCatalog,
  FunnelReferenceInput,
  ReferencePreviewItem,
  AuthResponse,
  RegisterResponse,
  CsrfResponse,
  DashboardData,
  Domain,
  FreeformBlockRequest,
  FreeformBlockResponse,
  Funnel,
  Integration,
  MetaPixel,
  MetaPixelRequest,
  SettingsData,
} from "./types";

const API_BASE = (
  (import.meta.env.VITE_API_URL as string | undefined) ?? ""
).replace(/\/$/, "");

let csrfToken: string | null = null;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function isUnsafeMethod(method: string) {
  return !["GET", "HEAD", "OPTIONS"].includes(method);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const headers = new Headers(init?.headers);

  if (init?.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (csrfToken && isUnsafeMethod(method)) {
    headers.set("X-CSRF-Token", csrfToken);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers,
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as
      | { message?: string; code?: string; requestId?: string }
      | null;

    if (response.status === 401 && !path.startsWith("/api/auth/")) {
      window.dispatchEvent(new Event("lever:unauthorized"));
    }

    throw new ApiError(
      payload?.message ?? "No pudimos completar la operación.",
      response.status,
      payload?.code,
      payload?.requestId,
    );
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function storeAuth(response: AuthResponse): AuthResponse {
  csrfToken = response.csrfToken ?? null;
  return response;
}

export const api = {
  auth: {
    login: async (email: string, password: string) =>
      storeAuth(
        await request<AuthResponse>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        }),
      ),
    register: (name: string, email: string, password: string) =>
      request<RegisterResponse>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      }),
    verifyEmail: async (email: string, code: string) =>
      storeAuth(
        await request<AuthResponse>("/api/auth/verify-email", {
          method: "POST",
          body: JSON.stringify({ email, code }),
        }),
      ),
    resendVerification: (email: string) =>
      request<{ message: string }>("/api/auth/verify-email/resend", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),
    me: () => request<AuthResponse>("/api/auth/me"),
    csrf: async () => {
      const response = await request<CsrfResponse>("/api/auth/csrf");
      csrfToken = response.csrfToken;
      return response;
    },
    refresh: async () =>
      storeAuth(
        await request<AuthResponse>("/api/auth/refresh", { method: "POST" }),
      ),
    logout: async () => {
      try {
        await request<void>("/api/auth/logout", { method: "POST" });
      } finally {
        csrfToken = null;
      }
    },
    forgotPassword: (email: string) =>
      request<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),
    resetPassword: (email: string, code: string, password: string) =>
      request<void>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, code, password }),
      }),
    changePassword: (currentPassword: string, newPassword: string) =>
      request<void>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      }),
    sessions: () =>
      request<Array<{ id: string; device: string; location: string; lastActive: string; current: boolean }>>(
        "/api/auth/sessions",
      ),
    revokeSession: (id: string) =>
      request<void>(`/api/auth/sessions/${id}`, { method: "DELETE" }),
    revokeOtherSessions: () =>
      request<void>("/api/auth/sessions", { method: "DELETE" }),
  },
  dashboard: {
    get: () => request<DashboardData>("/api/dashboard"),
  },
  funnels: {
    list: () => request<Funnel[]>("/api/funnels"),
    get: (id: string) => request<Funnel>(`/api/funnels/${id}`),
    create: (input: { name: string; method: "blank" | "template" | "ai" }) =>
      request<Funnel>("/api/funnels", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    update: (id: string, input: Partial<Funnel>) =>
      request<Funnel>(`/api/funnels/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    remove: (id: string) =>
      request<void>(`/api/funnels/${id}`, { method: "DELETE" }),
    duplicate: (id: string) =>
      request<Funnel>(`/api/funnels/${id}/duplicate`, { method: "POST" }),
    publish: (id: string) =>
      request<Funnel & { publicUrl?: string }>(`/api/funnels/${id}/publish`, {
        method: "POST",
      }),
  },
  domains: {
    list: () => request<Domain[]>("/api/domains"),
    create: (hostname: string, redirectApex = true) =>
      request<Domain>("/api/domains", {
        method: "POST",
        body: JSON.stringify({ hostname, redirectApex }),
      }),
    createPlatformSubdomain: (label: string) =>
      request<Domain>("/api/domains", {
        method: "POST",
        body: JSON.stringify({ hostname: label, domainType: "platform" }),
      }),
    verify: (id: string) =>
      request<Domain>(`/api/domains/${id}/verify`, { method: "POST" }),
    setPrimary: (id: string) =>
      request<Domain>(`/api/domains/${id}/primary`, { method: "PATCH" }),
    remove: (id: string) =>
      request<void>(`/api/domains/${id}`, { method: "DELETE" }),
  },
  integrations: {
    list: () => request<Integration[]>("/api/integrations"),
    connect: (id: string) =>
      request<Integration>(`/api/integrations/${id}/connect`, { method: "POST" }),
    disconnect: (id: string) =>
      request<Integration>(`/api/integrations/${id}/disconnect`, { method: "POST" }),
    configureAdcombo: (id: string, input: AdcomboConfigureRequest) =>
      request<Integration>(`/api/integrations/${id}/adcombo`, {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    testAdcombo: (id: string) =>
      request<{ ok: boolean; status: string }>(`/api/integrations/${id}/adcombo/test`, {
        method: "POST",
      }),
    metaPixels: (id: string) =>
      request<MetaPixel[]>(`/api/integrations/${id}/meta/pixels`),
    createMetaPixel: (id: string, input: MetaPixelRequest) =>
      request<MetaPixel>(`/api/integrations/${id}/meta/pixels`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    updateMetaPixel: (id: string, pixelRecordId: string, input: MetaPixelRequest) =>
      request<MetaPixel>(`/api/integrations/${id}/meta/pixels/${pixelRecordId}`, {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    deleteMetaPixel: (id: string, pixelRecordId: string) =>
      request<void>(`/api/integrations/${id}/meta/pixels/${pixelRecordId}`, {
        method: "DELETE",
      }),
    adcomboOffers: (id: string) =>
      request<AdcomboOffer[]>(`/api/integrations/${id}/adcombo/offers`),
    createAdcomboOffer: (id: string, input: AdcomboOfferRequest) =>
      request<AdcomboOffer>(`/api/integrations/${id}/adcombo/offers`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    updateAdcomboOffer: (id: string, offerId: string, input: AdcomboOfferRequest) =>
      request<AdcomboOffer>(`/api/integrations/${id}/adcombo/offers/${offerId}`, {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    deleteAdcomboOffer: (id: string, offerId: string) =>
      request<void>(`/api/integrations/${id}/adcombo/offers/${offerId}`, {
        method: "DELETE",
      }),
    adcomboOrders: (id: string, limit = 50) =>
      request<AdcomboOrderSummary[]>(`/api/integrations/${id}/adcombo/orders?limit=${limit}`),
    syncAdcomboStatus: (id: string, input: AdcomboStatusSyncRequest) =>
      request<{ orders: AdcomboStatusOrder[] }>(`/api/integrations/${id}/adcombo/status`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
  },
  settings: {
    get: () => request<SettingsData>("/api/settings"),
    updateProfile: (input: { name: string }) =>
      request<SettingsData>("/api/settings/profile", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    requestEmailChangeCode: () =>
      request<{
        status: string;
        sentTo: string;
        expiresInSeconds: number;
        resendAfterSeconds: number;
      }>("/api/settings/email/request-code", { method: "POST" }),
    verifyEmailChangeCode: (code: string) =>
      request<{ changeToken: string; expiresInSeconds: number }>(
        "/api/settings/email/verify-code",
        {
          method: "POST",
          body: JSON.stringify({ code }),
        },
      ),
    changeEmail: (input: { email: string; token: string }) =>
      request<SettingsData>("/api/settings/email", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    updateNotifications: (input: SettingsData["notifications"]) =>
      request<SettingsData>("/api/settings/notifications", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  ai: {
    skills: () => request<AiSkillCatalog>("/api/ai/skills"),
    landing: (input: AiLandingRequest) =>
      request<AiLandingResponse>("/api/ai/landing", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    landingDeepSeek: (input: AiLandingRequest) =>
      request<AiLandingResponse>("/api/ai/landing/deepseek", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    landingFreeform: (input: AiLandingRequest) =>
      request<AiLandingResponse>("/api/ai/landing/freeform", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    freeformBlock: (input: FreeformBlockRequest) =>
      request<FreeformBlockResponse>("/api/ai/landing/freeform/block", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    funnel: (input: AiFunnelRequest) =>
      request<AiFunnelResponse>("/api/ai/funnel", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    referencePreview: (input: { urls: FunnelReferenceInput[] }) =>
      request<{ references: ReferencePreviewItem[] }>("/api/ai/reference/preview", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    block: (input: AiBlockRequest) =>
      request<AiBlockResponse>("/api/ai/block", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  },
};
