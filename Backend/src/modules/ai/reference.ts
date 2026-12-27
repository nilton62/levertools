import { lookup } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import { parse } from "parse5";

export type ReferenceRole = "general" | "prelanding" | "landing" | "thank-you";

export interface ReferenceImage {
  url: string;
  alt?: string;
}

export interface ReferenceExtraction {
  url: string;
  role: ReferenceRole;
  finalUrl: string;
  title: string;
  description: string;
  siteName?: string;
  language?: string;
  product: {
    name?: string;
    brand?: string;
    description?: string;
    price?: string;
    currency?: string;
    availability?: string;
  };
  headings: string[];
  paragraphs: string[];
  bullets: string[];
  ctas: string[];
  forms: string[];
  faq: Array<{ question: string; answer: string }>;
  images: ReferenceImage[];
  warnings: string[];
}

const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const REQUEST_TIMEOUT_MS = 12_000;
const SKIP_TEXT_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "svg",
  "canvas",
  "template",
  "nav",
  "footer",
  "aside",
  "head",
]);

function clampText(value: string, max: number) {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function getAttr(element: any, name: string): string | undefined {
  return element.attrs?.find((attr: { name: string; value: string }) => attr.name === name)
    ?.value;
}

function hasAttr(element: any, name: string) {
  return Boolean(element.attrs?.some((attr: { name: string }) => attr.name === name));
}

function textContent(node: any): string {
  if (!node) return "";
  if (node.nodeName === "#text") return String(node.value ?? "");
  return (node.childNodes ?? []).map(textContent).join(" ");
}

function walk(node: any, callback: (element: any) => void) {
  if (node?.tagName) callback(node);
  for (const child of node?.childNodes ?? []) walk(child, callback);
}

function collect(node: any, predicate: (element: any) => boolean) {
  const out: any[] = [];
  walk(node, (element) => {
    if (predicate(element)) out.push(element);
  });
  return out;
}

function pushUnique(list: string[], value: string, maxLength = 500) {
  const text = clampText(value, maxLength);
  if (!text) return;
  const normalized = text.toLowerCase();
  if (list.some((item) => item.toLowerCase() === normalized)) return;
  list.push(text);
}

function isPublicIPv4(address: string) {
  const parts = address.split(".").map((part) => Number.parseInt(part, 10));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }
  const [a, b, c] = parts as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 192 && b === 0 && c === 0) return false;
  if (a === 192 && b === 0 && c === 2) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  if (a >= 224) return false;
  return true;
}

function isPublicIp(address: string) {
  const version = isIP(address);
  if (version === 4) return isPublicIPv4(address);
  if (version === 6) {
    const lower = address.toLowerCase();
    if (lower === "::" || lower === "::1") return false;
    if (lower.startsWith("::ffff:")) return isPublicIPv4(lower.slice(7));
    const first = Number.parseInt((lower.split(":")[0] || "0").padEnd(4, "0"), 16);
    if ((first & 0xfe00) === 0xfc00) return false; // fc00::/7
    if ((first & 0xffc0) === 0xfe80) return false; // fe80::/10
    if ((first & 0xff00) === 0xff00) return false; // ff00::/8
    if (lower.startsWith("64:ff9b:")) return false;
    return true;
  }
  return false;
}

export function validateReferenceUrl(raw: string) {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("La URL de referencia no es válida");
  }
  if (url.protocol !== "https:") {
    throw new Error("La URL de referencia debe usar https://");
  }
  if (url.username || url.password) throw new Error("La URL de referencia no es válida");
  if (url.port && url.port !== "443") throw new Error("La URL de referencia debe usar el puerto 443");
  if (url.href.length > 1000) throw new Error("La URL de referencia es demasiado larga");
  const hostname = url.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname === "metadata.google.internal" ||
    hostname === "metadata"
  ) {
    throw new Error("La URL apunta a un destino no permitido");
  }
  if (isIP(hostname) && !isPublicIp(hostname)) {
    throw new Error("La URL apunta a una dirección privada o no permitida");
  }
  return url;
}

async function resolvePublicHost(hostname: string) {
  const literal = isIP(hostname);
  if (literal) {
    if (!isPublicIp(hostname)) {
      throw new Error("La URL apunta a una dirección privada o no permitida");
    }
    return { address: hostname, family: literal as 4 | 6 };
  }
  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error("No pudimos resolver el dominio de la URL de referencia");
  }
  if (!addresses.length) throw new Error("No pudimos resolver el dominio de la URL de referencia");
  if (addresses.some((entry) => !isPublicIp(entry.address))) {
    throw new Error("La URL resuelve a una dirección privada o no permitida");
  }
  return { address: addresses[0]!.address, family: addresses[0]!.family as 4 | 6 };
}

async function fetchReferenceHop(url: URL, redirects: number): Promise<{ html: string; finalUrl: string }> {
  const validated = validateReferenceUrl(url.href);
  const resolved = await resolvePublicHost(validated.hostname);
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    const succeed = (result: { html: string; finalUrl: string }) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    let request: ReturnType<typeof httpsRequest>;
    try {
      request = httpsRequest(
        validated,
        {
          method: "GET",
          headers: {
            Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
            "Accept-Encoding": "identity",
            "User-Agent": "LevertoolsReferenceBot/1.0",
          },
          timeout: REQUEST_TIMEOUT_MS,
          lookup: ((_hostname: string, options: any, callback: any) => {
            if (options?.all) {
              callback(null, [{ address: resolved.address, family: resolved.family }]);
            } else {
              callback(null, resolved.address, resolved.family);
            }
          }) as any,
        },
        (response) => {
          const status = response.statusCode ?? 0;
          if ([301, 302, 303, 307, 308].includes(status)) {
            response.resume();
            const location = response.headers.location;
            if (!location) return fail(new Error("La URL respondió una redirección sin destino"));
            if (redirects >= MAX_REDIRECTS) return fail(new Error("Demasiadas redirecciones"));
            let nextUrl: URL;
            try {
              nextUrl = new URL(location, validated);
            } catch {
              return fail(new Error("La URL respondió una redirección inválida"));
            }
            fetchReferenceHop(nextUrl, redirects + 1).then(succeed, fail);
            return;
          }
          if (status < 200 || status >= 300) {
            response.resume();
            return fail(new Error(`La URL de referencia respondió HTTP ${status}`));
          }
          const contentType = String(response.headers["content-type"] ?? "");
          if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
            response.resume();
            return fail(new Error("La URL de referencia no devuelve HTML"));
          }
          const chunks: Buffer[] = [];
          let total = 0;
          response.on("data", (chunk: Buffer) => {
            total += chunk.length;
            if (total > MAX_HTML_BYTES) {
              request.destroy();
              fail(new Error("La página de referencia supera el tamaño máximo permitido"));
              return;
            }
            chunks.push(Buffer.from(chunk));
          });
          response.on("end", () => {
            succeed({
              html: Buffer.concat(chunks).toString("utf8"),
              finalUrl: validated.href,
            });
          });
          response.on("error", (error) => fail(new Error(`Error leyendo la referencia: ${error.message}`)));
        },
      );
    } catch (error) {
      return fail(
        new Error(
          `No pudimos descargar la referencia: ${error instanceof Error ? error.message : "error"}`,
        ),
      );
    }
    request.on("timeout", () => {
      request.destroy();
      fail(new Error("La URL de referencia tardó demasiado en responder"));
    });
    request.on("error", (error) => {
      fail(new Error(`No pudimos descargar la referencia: ${error.message}`));
    });
    request.end();
  });
}

export async function fetchReferenceHtml(rawUrl: string) {
  return fetchReferenceHop(validateReferenceUrl(rawUrl), 0);
}

function resolveImageUrl(raw: string, baseUrl: string) {
  const value = raw.trim().replace(/^['"]|['"]$/g, "");
  if (!value || value.startsWith("data:") || value.startsWith("blob:")) return null;
  try {
    const resolved = new URL(value, baseUrl);
    if (resolved.protocol !== "https:") return null;
    return resolved.href;
  } catch {
    return null;
  }
}

function parseSrcset(value: string, baseUrl: string) {
  const candidates: Array<{ url: string; score: number }> = [];
  for (const entry of value.split(",")) {
    const parts = entry.trim().split(/\s+/);
    const rawUrl = parts[0];
    if (!rawUrl) continue;
    const url = resolveImageUrl(rawUrl, baseUrl);
    if (!url) continue;
    const descriptor = parts[1] ?? "";
    const score = descriptor.endsWith("w")
      ? Number.parseFloat(descriptor)
      : descriptor.endsWith("x")
        ? Number.parseFloat(descriptor) * 1000
        : 1;
    candidates.push({ url, score: Number.isFinite(score) ? score : 1 });
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.url ?? null;
}

function parseJsonLd(html: string) {
  const product: ReferenceExtraction["product"] = {};
  const images: string[] = [];
  const faq: Array<{ question: string; answer: string }> = [];
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!value || typeof value !== "object") return;
    const record = value as Record<string, unknown>;
    if (Array.isArray(record["@graph"])) (record["@graph"] as unknown[]).forEach(visit);
    const types = (Array.isArray(record["@type"]) ? record["@type"] : [record["@type"]])
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.toLowerCase());
    if (types.includes("product")) {
      if (typeof record.name === "string" && !product.name) product.name = clampText(record.name, 200);
      if (typeof record.description === "string" && !product.description) {
        product.description = clampText(record.description, 1200);
      }
      const brand = record.brand;
      if (!product.brand) {
        if (typeof brand === "string") product.brand = clampText(brand, 120);
        else if (brand && typeof brand === "object") {
          const name = (brand as Record<string, unknown>).name;
          if (typeof name === "string") product.brand = clampText(name, 120);
        }
      }
      const rawImages = Array.isArray(record.image) ? record.image : [record.image];
      for (const image of rawImages) {
        if (typeof image === "string") images.push(image);
        else if (image && typeof image === "object") {
          const url = (image as Record<string, unknown>).url;
          if (typeof url === "string") images.push(url);
        }
      }
      visit(record.offers);
    }
    if (
      typeof record.price === "string" ||
      typeof record.price === "number" ||
      typeof record.lowPrice === "string" ||
      typeof record.lowPrice === "number"
    ) {
      const price = record.price ?? record.lowPrice;
      if (price !== undefined && !product.price) product.price = String(price);
      if (typeof record.priceCurrency === "string" && !product.currency) {
        product.currency = record.priceCurrency.toUpperCase();
      }
      if (typeof record.availability === "string" && !product.availability) {
        product.availability = record.availability.split("/").pop() ?? record.availability;
      }
      if (record.priceCurrency === undefined && typeof record.currency === "string" && !product.currency) {
        product.currency = record.currency.toUpperCase();
      }
    }
    if (types.includes("organization")) {
      if (typeof record.name === "string") {
        const siteName = clampText(record.name, 120);
        if (!product.brand) product.brand = siteName;
      }
    }
    if (types.includes("faqpage") && Array.isArray(record.mainEntity)) {
      for (const item of record.mainEntity as unknown[]) {
        if (!item || typeof item !== "object") continue;
        const questionRecord = item as Record<string, unknown>;
        const question = typeof questionRecord.name === "string" ? questionRecord.name : "";
        const answerRaw = questionRecord.acceptedAnswer;
        const answer =
          answerRaw && typeof answerRaw === "object"
            ? String((answerRaw as Record<string, unknown>).text ?? "")
            : "";
        if (question && answer) {
          faq.push({
            question: clampText(question, 300),
            answer: clampText(answer.replace(/<[^>]+>/g, " "), 600),
          });
        }
      }
    }
  };
  for (const match of scripts) {
    try {
      visit(JSON.parse(match[1] ?? ""));
    } catch {
      // Ignore malformed structured data.
    }
  }
  return { product, images, faq };
}

export function extractReferenceContent(
  html: string,
  url: string,
  role: ReferenceRole,
  finalUrl = url,
): ReferenceExtraction {
  const document = parse(html) as any;
  const elements = collect(document, () => true);
  const meta = (key: string) =>
    elements.find((element) => {
      if ((element.tagName ?? "").toLowerCase() !== "meta") return false;
      const name = (getAttr(element, "property") ?? getAttr(element, "name") ?? "").toLowerCase();
      return name === key.toLowerCase();
    });
  const metaContent = (key: string) => {
    const element = meta(key);
    return element ? getAttr(element, "content") : undefined;
  };
  const titleElement = elements.find((element) => (element.tagName ?? "").toLowerCase() === "title");
  const htmlElement = elements.find((element) => (element.tagName ?? "").toLowerCase() === "html");
  const ld = parseJsonLd(html);
  const headings: string[] = [];
  const paragraphs: string[] = [];
  const bullets: string[] = [];
  const ctas: string[] = [];
  const forms: string[] = [];
  const images: ReferenceImage[] = [];
  const warnings: string[] = [];
  const seenImages = new Set<string>();

  const addImage = (rawUrl: string | null | undefined, alt?: string) => {
    if (!rawUrl) return;
    const resolved = resolveImageUrl(rawUrl, finalUrl);
    if (!resolved || seenImages.has(resolved)) return;
    if (/[?&](?:w|h)=1(?:&|$)/i.test(resolved)) return;
    seenImages.add(resolved);
    images.push({ url: resolved, ...(alt?.trim() ? { alt: clampText(alt, 200) } : {}) });
  };

  for (const raw of ld.images) addImage(raw);
  addImage(metaContent("og:image"));
  addImage(metaContent("twitter:image"));

  const isHidden = (element: any) => {
    if (hasAttr(element, "hidden")) return true;
    if ((getAttr(element, "aria-hidden") ?? "").toLowerCase() === "true") return true;
    const style = (getAttr(element, "style") ?? "").replace(/\s+/g, "").toLowerCase();
    return style.includes("display:none") || style.includes("visibility:hidden");
  };

  const walkContent = (node: any, hiddenAncestor = false) => {
    if (!node) return;
    if (node.tagName) {
      const tag = String(node.tagName).toLowerCase();
      if (SKIP_TEXT_TAGS.has(tag)) return;
      if (isHidden(node)) hiddenAncestor = true;
      if (!hiddenAncestor) {
        const text = textContent(node);
        if (tag === "h1" || tag === "h2" || tag === "h3") pushUnique(headings, text, 240);
        else if (tag === "p") pushUnique(paragraphs, text, 700);
        else if (tag === "li") pushUnique(bullets, text, 400);
        else if (tag === "button") pushUnique(ctas, text, 120);
        else if (tag === "a") {
          const href = getAttr(node, "href") ?? "";
          const roleAttr = (getAttr(node, "role") ?? "").toLowerCase();
          const className = (getAttr(node, "class") ?? "").toLowerCase();
          if (roleAttr === "button" || /btn|button|cta/.test(className) || /reserv|compr|pedir|order|comenz|quiero/i.test(text)) {
            if (text.trim()) pushUnique(ctas, text, 120);
          }
          if (href && !href.startsWith("#")) {
            const img = collect(node, (child) => (child.tagName ?? "").toLowerCase() === "img")[0];
            if (img) addImage(getAttr(img, "src") ?? getAttr(img, "data-src"), getAttr(img, "alt"));
          }
        } else if (tag === "label") pushUnique(forms, text, 120);
        else if (tag === "input" || tag === "textarea" || tag === "select") {
          const placeholder = getAttr(node, "placeholder");
          if (placeholder) pushUnique(forms, placeholder, 120);
        } else if (tag === "img") {
          const width = Number.parseInt(getAttr(node, "width") ?? "", 10);
          const height = Number.parseInt(getAttr(node, "height") ?? "", 10);
          const tiny =
            (Number.isFinite(width) && width <= 2) || (Number.isFinite(height) && height <= 2);
          if (!tiny) {
            const alt = getAttr(node, "alt");
            const src =
              getAttr(node, "src") ??
              getAttr(node, "data-src") ??
              getAttr(node, "data-lazy-src") ??
              getAttr(node, "data-original");
            const srcset = getAttr(node, "srcset") ?? getAttr(node, "data-srcset");
            addImage(src ?? (srcset ? parseSrcset(srcset, finalUrl) : null), alt);
          }
        } else if (tag === "source") {
          const srcset = getAttr(node, "srcset") ?? getAttr(node, "data-srcset");
          if (srcset) addImage(parseSrcset(srcset, finalUrl));
        } else {
          const style = getAttr(node, "style") ?? "";
          for (const match of style.matchAll(/url\((['"]?)(https?:\/\/[^)'"]+)\1\)/gi)) {
            addImage(match[2]);
          }
        }
      }
    }
    for (const child of node.childNodes ?? []) walkContent(child, hiddenAncestor);
  };
  walkContent(document);

  const title =
    clampText(
      metaContent("og:title") ??
        ld.product.name ??
        (titleElement ? textContent(titleElement) : "") ??
        headings[0] ??
        "",
      160,
    ) || new URL(finalUrl).hostname;
  const description = clampText(
    metaContent("og:description") ??
      metaContent("description") ??
      ld.product.description ??
      paragraphs[0] ??
      "",
    600,
  );

  if (!images.length) warnings.push("No se detectaron imágenes en la referencia.");
  if (!headings.length && !paragraphs.length && !bullets.length) {
    warnings.push("La referencia no devolvió texto visible; puede requerir JavaScript para renderizarse.");
  }

  return {
    url,
    role,
    finalUrl,
    title,
    description,
    ...(metaContent("og:site_name") ? { siteName: clampText(metaContent("og:site_name")!, 120) } : {}),
    ...(htmlElement && getAttr(htmlElement, "lang")
      ? { language: clampText(getAttr(htmlElement, "lang")!, 20) }
      : {}),
    product: {
      ...(ld.product.name ? { name: ld.product.name } : {}),
      ...(ld.product.brand ? { brand: ld.product.brand } : {}),
      ...(ld.product.description ? { description: ld.product.description } : {}),
      ...(ld.product.price ? { price: ld.product.price } : {}),
      ...(ld.product.currency ? { currency: ld.product.currency } : {}),
      ...(ld.product.availability ? { availability: ld.product.availability } : {}),
    },
    headings: headings.slice(0, 20),
    paragraphs: paragraphs.slice(0, 30),
    bullets: bullets.slice(0, 30),
    ctas: ctas.slice(0, 12),
    forms: forms.slice(0, 12),
    faq: ld.faq.slice(0, 10),
    images: images.slice(0, 18),
    warnings,
  };
}

export function selectReferencesForStep(
  references: ReferenceExtraction[],
  stepKind: "prelanding" | "landing" | "sales" | "thank-you",
) {
  if (!references.length) return [];
  const role: ReferenceRole =
    stepKind === "prelanding"
      ? "prelanding"
      : stepKind === "thank-you"
        ? "thank-you"
        : "landing";
  const matched = references.filter(
    (reference) => reference.role === role || reference.role === "general",
  );
  return (matched.length ? matched : references).slice(0, 2);
}

export function formatReferenceContext(
  references: ReferenceExtraction[],
  stepKind: "prelanding" | "landing" | "sales" | "thank-you",
) {
  const selected = selectReferencesForStep(references, stepKind);
  if (!selected.length) return "";
  const compact = selected.map((reference) => ({
    rol: reference.role,
    url: reference.url,
    titulo: reference.title,
    descripcion: reference.description,
    marca: reference.product.brand ?? reference.siteName,
    producto: reference.product.name,
    precio: reference.product.price,
    moneda: reference.product.currency,
    disponibilidad: reference.product.availability,
    titulares: reference.headings.slice(0, 15),
    parrafos: reference.paragraphs.slice(0, 20),
    bullets: reference.bullets.slice(0, 20),
    ctas: reference.ctas.slice(0, 10),
    formularios: reference.forms.slice(0, 10),
    faq: reference.faq.slice(0, 6),
    imagenes: reference.images.slice(0, 12),
  }));
  const json = JSON.stringify(compact, null, 2);
  return json.length > 24_000 ? `${json.slice(0, 24_000)}\n... (contexto truncado)` : json;
}
