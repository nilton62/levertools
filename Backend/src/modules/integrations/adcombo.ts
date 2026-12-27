import type { Config } from "../../config.js";

export interface AdcomboConfig {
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

export interface AdcomboOfferDto extends AdcomboConfig {
  id: string;
  label: string;
  createdAt: string;
  updatedAt: string;
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function adcomboConfigFromOfferRow(row: any): AdcomboConfig {
  const config: AdcomboConfig = {
    offerId: Number(row.adcombo_offer_id),
    countryCode: String(row.country_code).toUpperCase(),
    price: Number(row.price),
  };
  const currency = optionalString(row.currency);
  if (currency) config.currency = currency.toUpperCase();
  const variantId = optionalString(row.variant_id);
  if (variantId) config.variantId = variantId;
  if (row.shipment_price !== null && row.shipment_price !== undefined) {
    config.shipmentPrice = Number(row.shipment_price);
  }
  const mapping: Array<[keyof AdcomboConfig & string, unknown]> = [
    ["policyUrl", row.policy_url],
    ["subacc", row.subacc],
    ["subacc2", row.subacc2],
    ["subacc3", row.subacc3],
    ["subacc4", row.subacc4],
    ["utmSource", row.utm_source],
    ["utmMedium", row.utm_medium],
    ["utmCampaign", row.utm_campaign],
    ["utmTerm", row.utm_term],
    ["utmContent", row.utm_content],
  ];
  for (const [key, raw] of mapping) {
    const value = optionalString(raw);
    if (value) (config as unknown as Record<string, unknown>)[key] = value;
  }
  return config;
}

export function adcomboOfferDto(row: any): AdcomboOfferDto {
  return {
    id: row.id,
    label: typeof row.label === "string" && row.label.trim() ? row.label.trim() : `Oferta #${row.adcombo_offer_id}`,
    ...adcomboConfigFromOfferRow(row),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export interface AdcomboOrderCustomer {
  phone: string;
  name?: string | undefined;
  email?: string | undefined;
  address?: string | undefined;
  street?: string | undefined;
  house?: string | undefined;
  housing?: string | undefined;
  apartment?: string | undefined;
  entrance?: string | undefined;
  floor?: string | undefined;
  district?: string | undefined;
  locality?: string | undefined;
  city?: string | undefined;
  postalCode?: string | undefined;
  comment?: string | undefined;
  quantity?: number | undefined;
  ip: string;
  baseUrl?: string | undefined;
  referrer?: string | undefined;
  internalOrderId: string;
  clickId?: string | undefined;
  subacc?: string | undefined;
  subacc2?: string | undefined;
  subacc3?: string | undefined;
  subacc4?: string | undefined;
  utmSource?: string | undefined;
  utmMedium?: string | undefined;
  utmCampaign?: string | undefined;
  utmTerm?: string | undefined;
  utmContent?: string | undefined;
}

export interface AdcomboCreateResponse {
  code: string;
  msg?: string;
  order_id: number | string;
  is_double?: boolean;
  goods_id?: string;
  esub?: string;
  warning?: string[];
  async_save?: boolean;
}

export interface AdcomboStatusOrder {
  order_id: number | string;
  created?: string;
  offer_name?: string;
  country_code?: string;
  ip?: string;
  status?: string;
  price?: number;
  currency_code?: string;
  subacc_1?: string;
  subacc_2?: string;
  subacc_3?: string;
  subacc_4?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  buyout_status?: string;
  [key: string]: unknown;
}

export class AdcomboApiError extends Error {
  constructor(
    readonly status: number,
    readonly upstreamError: string,
    message = upstreamError,
  ) {
    super(message);
    this.name = "AdcomboApiError";
  }
}

type ParamValue = string | number | boolean | undefined | null;

function appendParams(target: URLSearchParams, params: Record<string, ParamValue>) {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string" && value.trim() === "") continue;
    target.set(key, String(value));
  }
}

async function adcomboRequest(
  serverConfig: Config,
  method: "GET" | "POST" | "PUT",
  path: string,
  params: Record<string, ParamValue>,
  timeoutMs = 30_000,
) {
  const baseUrl = serverConfig.ADCOMBO_API_BASE_URL.replace(/\/+$/, "");
  const url = new URL(`${baseUrl}${path}`);
  const search = new URLSearchParams();
  if (method === "GET") appendParams(search, params);
  if (search.toString()) url.search = search.toString();
  const body = method === "GET" ? undefined : (() => {
    const form = new URLSearchParams();
    appendParams(form, params);
    return form.toString();
  })();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      },
      ...(body ? { body } : {}),
      signal: controller.signal,
    });
  } catch (error) {
    if ((error as { name?: string }).name === "AbortError") {
      throw new AdcomboApiError(504, "timeout", "Adcombo no respondió a tiempo");
    }
    throw new AdcomboApiError(502, "network_error", "No pudimos conectar con Adcombo");
  } finally {
    clearTimeout(timer);
  }

  let data: Record<string, unknown> | null;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }

  if (!response.ok || data?.code === "error") {
    const upstream = String(
      data?.error ?? data?.msg ?? `HTTP ${response.status}`,
    ).slice(0, 500);
    throw new AdcomboApiError(response.status, upstream);
  }
  if (!data || typeof data !== "object") {
    throw new AdcomboApiError(520, "invalid_response", "Respuesta inválida de Adcombo");
  }
  return data;
}

export async function createAdcomboOrder(
  serverConfig: Config,
  apiKey: string,
  adcomboConfig: AdcomboConfig,
  customer: AdcomboOrderCustomer,
): Promise<AdcomboCreateResponse> {
  const params: Record<string, ParamValue> = {
    api_key: apiKey,
    offer_id: adcomboConfig.offerId,
    country_code: adcomboConfig.countryCode,
    price: adcomboConfig.price,
    currency: adcomboConfig.currency,
    variant_id: adcomboConfig.variantId,
    shipment_price: adcomboConfig.shipmentPrice,
    policy_url: adcomboConfig.policyUrl,
    ip: customer.ip,
    phone: customer.phone,
    name: customer.name,
    email: customer.email,
    address: customer.address,
    street: customer.street,
    house: customer.house,
    housing: customer.housing,
    apartment: customer.apartment,
    entrance: customer.entrance,
    floor: customer.floor,
    district: customer.district,
    locality: customer.locality,
    city: customer.city,
    postal_code: customer.postalCode,
    comment: customer.comment,
    quantity: customer.quantity ?? 1,
    ext_in_id: customer.internalOrderId,
    base_url: customer.baseUrl,
    referrer: customer.referrer,
    click_id: customer.clickId,
    subacc: customer.subacc ?? adcomboConfig.subacc,
    subacc2: customer.subacc2 ?? adcomboConfig.subacc2,
    subacc3: customer.subacc3 ?? adcomboConfig.subacc3,
    subacc4: customer.subacc4 ?? adcomboConfig.subacc4,
    utm_source: customer.utmSource ?? adcomboConfig.utmSource,
    utm_medium: customer.utmMedium ?? adcomboConfig.utmMedium,
    utm_campaign: customer.utmCampaign ?? adcomboConfig.utmCampaign,
    utm_term: customer.utmTerm ?? adcomboConfig.utmTerm,
    utm_content: customer.utmContent ?? adcomboConfig.utmContent,
  };
  const data = await adcomboRequest(serverConfig, "GET", "/api/v2/order/create/", params);
  if (typeof data.order_id !== "number" && typeof data.order_id !== "string") {
    throw new AdcomboApiError(520, "invalid_response", "Adcombo no devolvió order_id");
  }
  return data as unknown as AdcomboCreateResponse;
}

export async function testAdcomboConnection(serverConfig: Config, apiKey: string) {
  const now = Math.floor(Date.now() / 1000);
  await adcomboRequest(serverConfig, "GET", "/api/v2/order/status/", {
    api_key: apiKey,
    ts: now - 3600,
    te: now,
  });
  return true;
}

export async function checkAdcomboDuplicate(
  serverConfig: Config,
  apiKey: string,
  offerId: number,
  phone: string,
) {
  const data = await adcomboRequest(serverConfig, "POST", "/order/check_for_duplicate/", {
    api_key: apiKey,
    offer_id: offerId,
    phone,
  });
  return Boolean(data.is_duplicate);
}

export async function updateAdcomboOrder(
  serverConfig: Config,
  apiKey: string,
  orderId: string | number,
  updates: {
    email?: string | undefined;
    address?: string | undefined;
    cc?: Record<string, string> | undefined;
  },
) {
  const params: Record<string, ParamValue> = {
    api_key: apiKey,
    order_id: orderId,
    email: updates.email,
    address: updates.address,
  };
  for (const [key, value] of Object.entries(updates.cc ?? {})) {
    if (!/^cc_[a-zA-Z0-9_]+$/.test(key)) continue;
    params[key] = value;
  }
  await adcomboRequest(serverConfig, "PUT", "/api/v2/order/update/", params);
  return { ok: true };
}

export async function getAdcomboOrdersStatus(
  serverConfig: Config,
  apiKey: string,
  query: {
    orders?: string[] | undefined;
    ts?: number | undefined;
    te?: number | undefined;
    currency?: string | undefined;
    extraArgs?: string[] | undefined;
    withBuyoutStatus?: boolean | undefined;
  },
) {
  const params: Record<string, ParamValue> = {
    api_key: apiKey,
    orders: query.orders?.length ? query.orders.join(",") : undefined,
    ts: query.ts,
    te: query.te,
    currency: query.currency,
    extra_args: query.extraArgs?.length ? query.extraArgs.join(",") : undefined,
    with_buyout_status: query.withBuyoutStatus ? "1" : undefined,
  };
  const data = await adcomboRequest(serverConfig, "GET", "/api/v2/order/status/", params);
  return Array.isArray(data.data) ? (data.data as AdcomboStatusOrder[]) : [];
}

export function parseAdcomboConfig(raw: unknown): AdcomboConfig | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const offerId = Number(value.offerId);
  const price = Number(value.price);
  const countryCode = typeof value.countryCode === "string" ? value.countryCode.toUpperCase() : "";
  if (!Number.isInteger(offerId) || offerId <= 0) return null;
  if (!Number.isFinite(price) || price < 0) return null;
  if (!/^[A-Z]{2}$/.test(countryCode)) return null;
  const config: AdcomboConfig = { offerId, countryCode, price };
  const optionalStrings = [
    "currency",
    "variantId",
    "policyUrl",
    "subacc",
    "subacc2",
    "subacc3",
    "subacc4",
    "utmSource",
    "utmMedium",
    "utmCampaign",
    "utmTerm",
    "utmContent",
  ] as const;
  for (const key of optionalStrings) {
    if (typeof value[key] === "string" && value[key].trim()) {
      config[key] = value[key].trim();
    }
  }
  if (value.shipmentPrice !== undefined && value.shipmentPrice !== null && value.shipmentPrice !== "") {
    const shipmentPrice = Number(value.shipmentPrice);
    if (Number.isFinite(shipmentPrice) && shipmentPrice >= 0) config.shipmentPrice = shipmentPrice;
  }
  return config;
}
