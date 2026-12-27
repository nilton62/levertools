import { parseFragment, serialize, serializeOuter } from "parse5";
import { ValidationError } from "../../errors.js";

type HtmlElement = {
  nodeName: string;
  tagName?: string;
  attrs?: Array<{ name: string; value: string }>;
  childNodes?: any[];
  parentNode?: any;
  value?: string;
};

export const ADCOMBO_ORDER_ACTION = "/api/public/adcombo/orders";

export type FreeformPatchField =
  | "text"
  | "image"
  | "link"
  | "video"
  | "form"
  | "style"
  | "palette";

export interface FreeformPatch {
  nodeId: string;
  field: FreeformPatchField;
  value: unknown;
}

export interface FreeformField {
  key: string;
  nodeId: string;
  field: FreeformPatchField;
  kind: "text" | "image" | "link" | "video" | "form";
  label: string;
  value: string;
}

export interface FreeformBlock {
  id: string;
  type: string;
  label: string;
  anchorId: string;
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
  palette: FreeformPaletteColor[];
  blocks: FreeformBlock[];
}

export interface FreeformArtifactData {
  html: string;
  css: string;
  js: string;
  manifest: FreeformManifest;
}

const BLOCK_TAGS = new Set(["section", "header", "footer", "main"]);
const FIELD_TAGS = new Set(["h1", "h2", "h3", "h4", "p", "li", "button", "a", "img", "video", "iframe", "form"]);
const STYLE_KEYS: Record<string, string> = {
  color: "color",
  backgroundColor: "background-color",
  fontSize: "font-size",
  fontWeight: "font-weight",
  fontFamily: "font-family",
  textAlign: "text-align",
  padding: "padding",
  paddingTop: "padding-top",
  paddingBottom: "padding-bottom",
  paddingLeft: "padding-left",
  paddingRight: "padding-right",
  marginTop: "margin-top",
  marginBottom: "margin-bottom",
  borderRadius: "border-radius",
  border: "border",
  boxShadow: "box-shadow",
  opacity: "opacity",
  maxWidth: "max-width",
  letterSpacing: "letter-spacing",
  lineHeight: "line-height",
  textTransform: "text-transform",
  gap: "gap",
};

function isElement(node: any): node is HtmlElement {
  return Boolean(node && node.tagName);
}

function getAttr(element: HtmlElement, name: string) {
  return element.attrs?.find((attr) => attr.name === name)?.value;
}

function hasAttr(element: HtmlElement, name: string) {
  return Boolean(element.attrs?.some((attr) => attr.name === name));
}

function setAttr(element: HtmlElement, name: string, value: string) {
  element.attrs ??= [];
  const existing = element.attrs.find((attr) => attr.name === name);
  if (existing) existing.value = value;
  else element.attrs.push({ name, value });
}

function removeAttr(element: HtmlElement, name: string) {
  if (!element.attrs) return;
  element.attrs = element.attrs.filter((attr) => attr.name !== name);
}

function textContent(node: any): string {
  if (!node) return "";
  if (node.nodeName === "#text") return String(node.value ?? "");
  return (node.childNodes ?? []).map(textContent).join("");
}

function walk(node: any, callback: (element: HtmlElement) => boolean | void) {
  if (isElement(node)) {
    const result = callback(node);
    if (result === false) return;
  }
  for (const child of node.childNodes ?? []) walk(child, callback);
}

function collect(node: any, predicate: (element: HtmlElement) => boolean): HtmlElement[] {
  const out: HtmlElement[] = [];
  walk(node, (element) => {
    if (predicate(element)) out.push(element);
  });
  return out;
}

function slugType(element: HtmlElement) {
  const explicit = getAttr(element, "data-lt-type");
  if (explicit) return explicit;
  const tag = element.tagName ?? "section";
  if (tag === "header") return "hero";
  if (tag === "footer") return "footer";
  if (tag === "main") return "solution";
  return "section";
}

function labelForType(type: string) {
  const labels: Record<string, string> = {
    hero: "Hero",
    navbar: "Navegación",
    features: "Características",
    benefits: "Beneficios",
    problem: "Problema",
    solution: "Solución",
    offer: "Oferta",
    pricing: "Precios",
    testimonial: "Testimonio",
    proof: "Prueba social",
    faq: "Preguntas frecuentes",
    cta: "CTA",
    prelanding: "Prelanding",
    landing: "Landing",
    sales: "Landing de ventas",
    "thank-you": "Página de gracias",
    footer: "Footer",
    custom: "Sección",
    section: "Sección",
  };
  return labels[type] ?? type;
}

function inferFieldName(tag: string) {
  if (tag === "img") return "image";
  if (tag === "video" || tag === "iframe") return "video";
  if (tag === "form") return "action";
  if (tag === "a" || tag === "button") return "cta";
  if (tag === "h1" || tag === "h2") return "headline";
  return "text";
}

function videoSource(element: HtmlElement) {
  const direct = getAttr(element, "src");
  if (direct) return direct;
  const source = (element.childNodes ?? []).find((node: any) => node.tagName === "source");
  return source ? getAttr(source, "src") ?? "" : "";
}

function linkValue(element: HtmlElement) {
  if (element.tagName === "a") return getAttr(element, "href") ?? "";
  return getAttr(element, "data-lt-href") ?? getAttr(element, "href") ?? "";
}

function isLink(element: HtmlElement) {
  if (element.tagName === "a") return true;
  if (element.tagName !== "button") return false;
  let parent = element.parentNode as HtmlElement | undefined;
  while (parent) {
    if (parent.tagName === "form") return false;
    parent = parent.parentNode;
  }
  return true;
}

function sanitizeUrl(value: string, mode: "link" | "image" | "video" | "form"): string | null {
  const text = value.trim();
  if (!text) return "";
  if (mode === "image" && /^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i.test(text)) {
    return text;
  }
  if (text.startsWith("#")) return /^#[^\s"'<>]*$/.test(text) ? text : null;
  if (text.startsWith("?")) return /^\?[^\s"'<>]*$/.test(text) ? text : null;
  if (text.startsWith("/")) return text.startsWith("//") ? null : text;
  try {
    const url = new URL(text);
    return url.protocol === "https:" ? text : null;
  } catch {
    return null;
  }
}

function normalizeVideoSource(element: HtmlElement, value: string) {
  if (element.tagName !== "iframe") return value;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return value;
    if (url.hostname === "youtu.be" && url.pathname.length > 1) {
      return `https://www.youtube.com/embed/${encodeURIComponent(url.pathname.slice(1))}`;
    }
    if (/(^|\.)youtube\.com$/.test(url.hostname)) {
      const id = url.searchParams.get("v");
      if (url.pathname === "/watch" && id) return `https://www.youtube.com/embed/${encodeURIComponent(id)}`;
    }
    if (/(^|\.)vimeo\.com$/.test(url.hostname)) {
      const match = /^\/(?:video\/)?(\d+)/.exec(url.pathname);
      if (match?.[1] && !url.pathname.startsWith("/video/")) {
        return `https://player.vimeo.com/video/${match[1]}`;
      }
    }
  } catch {
    return value;
  }
  return value;
}

const COLOR_TOKEN_RE =
  /rgba?\([^)]*\)|hsla?\([^)]*\)|#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![0-9a-f])/gi;

type ParsedColor = { r: number; g: number; b: number; a: number };

function clampColor(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = ((((h % 360) + 360) % 360) / 360);
  const sat = clampColor(s, 0, 1);
  const light = clampColor(l, 0, 1);
  if (sat === 0) return [light * 255, light * 255, light * 255];
  const q = light < 0.5 ? light * (1 + sat) : light + sat - light * sat;
  const p = 2 * light - q;
  const channel = (t: number) => {
    let value = t;
    if (value < 0) value += 1;
    if (value > 1) value -= 1;
    if (value < 1 / 6) return p + (q - p) * 6 * value;
    if (value < 1 / 2) return q;
    if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
    return p;
  };
  return [channel(hue + 1 / 3) * 255, channel(hue) * 255, channel(hue - 1 / 3) * 255];
}

function parseColorToken(token: string): ParsedColor | null {
  const text = token.trim();
  if (!text) return null;
  if (text.startsWith("#")) {
    const hex = text.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = Number.parseInt(hex[0]! + hex[0], 16);
      const g = Number.parseInt(hex[1]! + hex[1], 16);
      const b = Number.parseInt(hex[2]! + hex[2], 16);
      const a = hex.length === 4 ? Number.parseInt(hex[3]! + hex[3], 16) / 255 : 1;
      if ([r, g, b, a].some((value) => Number.isNaN(value))) return null;
      return { r, g, b, a };
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = Number.parseInt(hex.slice(0, 2), 16);
      const g = Number.parseInt(hex.slice(2, 4), 16);
      const b = Number.parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1;
      if ([r, g, b, a].some((value) => Number.isNaN(value))) return null;
      return { r, g, b, a };
    }
    return null;
  }
  const rgb = /^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(
    text,
  );
  if (rgb) {
    const channel = (raw: string) =>
      raw.includes("%") ? clampColor(Number.parseFloat(raw) * 2.55, 0, 255) : clampColor(Number.parseFloat(raw), 0, 255);
    const alpha = (raw: string | undefined) => {
      if (raw === undefined) return 1;
      return raw.includes("%")
        ? clampColor(Number.parseFloat(raw) / 100, 0, 1)
        : clampColor(Number.parseFloat(raw), 0, 1);
    };
    const r = channel(rgb[1]!);
    const g = channel(rgb[2]!);
    const b = channel(rgb[3]!);
    const a = alpha(rgb[4]);
    if ([r, g, b, a].some((value) => Number.isNaN(value))) return null;
    return { r, g, b, a };
  }
  const hsl = /^hsla?\(\s*([+-]?[\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(
    text,
  );
  if (hsl) {
    const h = Number.parseFloat(hsl[1]!);
    const s = Number.parseFloat(hsl[2]!) / 100;
    const l = Number.parseFloat(hsl[3]!) / 100;
    const rawAlpha = hsl[4];
    const a =
      rawAlpha === undefined
        ? 1
        : rawAlpha.includes("%")
          ? clampColor(Number.parseFloat(rawAlpha) / 100, 0, 1)
          : clampColor(Number.parseFloat(rawAlpha), 0, 1);
    if ([h, s, l, a].some((value) => Number.isNaN(value))) return null;
    const [r, g, b] = hslToRgb(h, s, l);
    return { r, g, b, a };
  }
  return null;
}

function colorToHex(color: ParsedColor) {
  const part = (value: number) =>
    Math.round(clampColor(value, 0, 255))
      .toString(16)
      .padStart(2, "0");
  return `#${part(color.r)}${part(color.g)}${part(color.b)}`;
}

function formatAlpha(value: number) {
  return String(Number(value.toFixed(3)));
}

function replaceColorsInText(text: string, overrides: Record<string, string>) {
  if (!text || !Object.keys(overrides).length) return text;
  return text.replace(COLOR_TOKEN_RE, (token) => {
    const parsed = parseColorToken(token);
    if (!parsed) return token;
    const next = overrides[colorToHex(parsed)];
    if (!next) return token;
    const nextColor = parseColorToken(next);
    if (!nextColor) return token;
    if (parsed.a >= 0.999) return colorToHex(nextColor);
    return `rgba(${Math.round(nextColor.r)}, ${Math.round(nextColor.g)}, ${Math.round(nextColor.b)}, ${formatAlpha(parsed.a)})`;
  });
}

function collectPaletteOverrides(patches: FreeformPatch[] | undefined | null) {
  const overrides: Record<string, string> = {};
  for (const patch of patches ?? []) {
    if (patch.field !== "palette" || !patch.value || typeof patch.value !== "object") continue;
    for (const [rawKey, rawValue] of Object.entries(patch.value as Record<string, unknown>)) {
      if (typeof rawValue !== "string") continue;
      const oldColor = parseColorToken(rawKey);
      const nextColor = parseColorToken(rawValue);
      if (!oldColor || !nextColor) continue;
      overrides[colorToHex(oldColor)] = colorToHex(nextColor);
    }
  }
  return overrides;
}

const PALETTE_ROLES: Array<[RegExp, string]> = [
  [/^(?:lt-)?bg$|background|backdrop|base/i, "Fondo"],
  [/^(?:lt-)?surface$|card|panel|elevated/i, "Superficie"],
  [/^(?:lt-)?text$|foreground|font|ink/i, "Texto"],
  [/muted|subtle|secondary|placeholder/i, "Texto secundario"],
  [/border|line|divider|stroke/i, "Borde"],
  [/primary|brand|main|base-color/i, "Principal"],
  [/accent|highlight|secondary-color/i, "Acento"],
  [/success|ok|positive/i, "Éxito"],
  [/danger|error|negative|destructive/i, "Error"],
  [/warning|warn/i, "Aviso"],
];

function paletteRole(variables: string[]): { label?: string; order: number } {
  for (const variable of variables) {
    const name = variable.replace(/^--(?:lt-)?/i, "");
    for (const [index, [pattern, label]] of PALETTE_ROLES.entries()) {
      if (pattern.test(name)) return { label, order: index };
    }
  }
  return { order: PALETTE_ROLES.length };
}

export function extractFreeformPalette(html: string, css: string): FreeformPaletteColor[] {
  const entries = new Map<string, { key: string; count: number; variables: string[] }>();
  const cleanCss = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const htmlColors = [...html.matchAll(/\b(?:style|fill|stroke|color|bgcolor)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
    .map((match) => match[1] ?? match[2] ?? "")
    .join(";");

  const scan = (text: string, variables: string[] = []) => {
    for (const match of text.matchAll(COLOR_TOKEN_RE)) {
      const parsed = parseColorToken(match[0]);
      if (!parsed) continue;
      const key = colorToHex(parsed);
      const entry = entries.get(key) ?? { key, count: 0, variables: [] };
      entry.count += 1;
      for (const variable of variables) {
        if (!entry.variables.includes(variable)) entry.variables.push(variable);
      }
      entries.set(key, entry);
    }
  };

  const variableColors = new Map<string, string[]>();
  for (const match of cleanCss.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;{}]+)/g)) {
    const variable = match[1]!;
    const token = match[2]!.match(COLOR_TOKEN_RE)?.[0];
    if (!token) continue;
    const parsed = parseColorToken(token);
    if (!parsed) continue;
    const key = colorToHex(parsed);
    variableColors.set(key, [...(variableColors.get(key) ?? []), variable]);
  }
  scan(cleanCss);
  scan(htmlColors);
  for (const [key, variables] of variableColors) {
    const entry = entries.get(key);
    if (!entry) continue;
    for (const variable of variables) {
      if (!entry.variables.includes(variable)) entry.variables.push(variable);
    }
  }

  const sorted = [...entries.values()]
    .map((entry) => ({ ...entry, role: paletteRole(entry.variables) }))
    .sort((a, b) => a.role.order - b.role.order || b.count - a.count || a.key.localeCompare(b.key));

  const usedLabels = new Map<string, number>();
  let unknownIndex = 0;
  return sorted.map((entry) => {
    let label = entry.role.label;
    if (!label) {
      unknownIndex += 1;
      label = `Color ${unknownIndex}`;
    } else if (usedLabels.has(label)) {
      const suffix = entry.variables[0]?.replace(/^--/, "");
      label = suffix ? `${label} (${suffix})` : `${label} ${usedLabels.get(label)! + 1}`;
    }
    usedLabels.set(entry.role.label ?? label, (usedLabels.get(entry.role.label ?? label) ?? 0) + 1);
    return {
      key: entry.key,
      label,
      value: entry.key,
      ...(entry.variables[0] ? { variable: entry.variables[0] } : {}),
      count: entry.count,
    };
  });
}

function fieldsForBlock(block: HtmlElement, blockId: string): FreeformField[] {
  const fields: FreeformField[] = [];
  const explicit = collect(block, (element) => Boolean(getAttr(element, "data-lt-field")));

  // Do not include fields that belong to a nested annotated block.
  const nestedBlockIds = new Set(
    collect(block, (element) => element !== block && hasAttr(element, "data-lt-block"))
      .map((element) => getAttr(element, "data-lt-id") ?? ""),
  );

  let candidates = explicit.filter((element) => {
    let parent = element.parentNode as HtmlElement | undefined;
    while (parent && parent !== block) {
      if (parent.attrs && hasAttr(parent, "data-lt-block") && nestedBlockIds.has(getAttr(parent, "data-lt-id") ?? "")) {
        return false;
      }
      parent = parent.parentNode;
    }
    return true;
  });

  if (!candidates.length) {
    candidates = collect(block, (element) => {
      if (!element.tagName || !FIELD_TAGS.has(element.tagName)) return false;
      let parent = element.parentNode as HtmlElement | undefined;
      while (parent && parent !== block) {
        if (parent.attrs && hasAttr(parent, "data-lt-block")) return false;
        parent = parent.parentNode;
      }
      return true;
    }).slice(0, 16);
  }

  let index = 0;
  for (const element of candidates) {
    index += 1;
    const tag = element.tagName ?? "div";
    const nodeId = getAttr(element, "data-lt-id") || `${blockId}-field-${index}`;
    setAttr(element, "data-lt-id", nodeId);
    const name = getAttr(element, "data-lt-field") || inferFieldName(tag);
    setAttr(element, "data-lt-field", name);
    const editable = getAttr(element, "data-lt-editable");
    const inferredKind =
      tag === "img"
        ? "image"
        : tag === "video" || tag === "iframe"
          ? "video"
          : tag === "form"
            ? "form"
            : isLink(element)
              ? "link"
              : "text";
    const allowedKinds = new Set(["image", "link", "text", "video", "form"]);
    const kind = editable && allowedKinds.has(editable) ? (editable as FreeformField["kind"]) : inferredKind;
    const value =
      kind === "image"
        ? getAttr(element, "src") ?? ""
        : kind === "link"
          ? linkValue(element)
          : kind === "video"
            ? videoSource(element)
            : kind === "form"
              ? getAttr(element, "action") ?? ""
              : textContent(element).trim();
    const label = getAttr(element, "data-lt-label") ?? name;

    if (kind === "link" && textContent(element).trim()) {
      fields.push({
        key: `${nodeId}:text`,
        nodeId,
        field: "text",
        kind: "text",
        label: `${label} (texto)`,
        value: textContent(element).trim(),
      });
    }
    fields.push({
      key: `${nodeId}:${kind}`,
      nodeId,
      field: kind,
      kind,
      label,
      value,
    });
  }
  return fields;
}

const DANGEROUS_SVG_TAGS = new Set([
  "script",
  "foreignobject",
  "iframe",
  "object",
  "embed",
  "base",
  "meta",
  "link",
  "style",
]);

function sanitizeSvgTree(node: any) {
  if (isElement(node) && node.attrs) {
    node.attrs = node.attrs.filter((attr: { name: string; value: string }) => {
      const name = attr.name.toLowerCase();
      const value = String(attr.value ?? "").trim();
      if (name.startsWith("on")) return false;
      if (/javascript\s*:/i.test(value)) return false;
      if (name === "style" && /expression\s*\(|javascript\s*:/i.test(value)) return false;
      if (name === "href" || name === "xlink:href") {
        return /^(#|https:\/\/|data:image\/)/i.test(value);
      }
      return true;
    });
  }
  if (!node.childNodes) return;
  node.childNodes = node.childNodes.filter((child: any) => {
    if (!isElement(child)) return true;
    const tag = (child.tagName ?? "").toLowerCase();
    if (DANGEROUS_SVG_TAGS.has(tag)) return false;
    sanitizeSvgTree(child);
    return true;
  });
}

function sanitizeInlineSvgs(fragment: any) {
  const svgs = collect(fragment, (element) => (element.tagName ?? "").toLowerCase() === "svg");
  for (const svg of svgs) {
    sanitizeSvgTree(svg);
    if (!hasAttr(svg, "focusable")) setAttr(svg, "focusable", "false");
  }
}

export function analyzeFreeformArtifact(
  html: string,
  meta?: { title?: string; description?: string },
  css = "",
): { html: string; manifest: FreeformManifest } {
  const fragment = parseFragment(html) as any;
  sanitizeInlineSvgs(fragment);
  let blocks = collect(fragment, (element) => hasAttr(element, "data-lt-block"));

  if (!blocks.length) {
    let candidates = collect(fragment, (element) => Boolean(element.tagName && BLOCK_TAGS.has(element.tagName)));
    if (!candidates.length) {
      candidates = (fragment.childNodes ?? []).filter((node: any) => isElement(node));
    }
    blocks = candidates;
  }

  // Keep outer blocks only: avoid a block nested inside another block.
  const blockSet = new Set(blocks);
  blocks = blocks.filter((block) => {
    let parent = block.parentNode as HtmlElement | undefined;
    while (parent) {
      if (blockSet.has(parent)) return false;
      parent = parent.parentNode;
    }
    return true;
  });

  if (!blocks.length) {
    throw new ValidationError("El HTML libre no contiene secciones detectables");
  }

  const manifestBlocks: FreeformBlock[] = blocks.map((block, index) => {
    const explicitId = getAttr(block, "data-lt-id");
    const id = explicitId || `block-${index + 1}`;
    const type = slugType(block);
    setAttr(block, "data-lt-block", "");
    setAttr(block, "data-lt-id", id);
    setAttr(block, "data-lt-type", type);
    let anchorId = getAttr(block, "id");
    if (!anchorId) {
      anchorId = id;
      setAttr(block, "id", anchorId);
    }
    return {
      id,
      type,
      label: getAttr(block, "data-lt-label") ?? labelForType(type),
      anchorId,
      fields: fieldsForBlock(block, id),
    };
  });

  return {
    html: serialize(fragment),
    manifest: {
      meta: {
        title: meta?.title ?? "",
        description: meta?.description ?? "",
      },
      palette: extractFreeformPalette(html, css),
      blocks: manifestBlocks,
    },
  };
}

function mergeStyle(existing: string | undefined, value: unknown) {
  if (!value || typeof value !== "object") return existing ?? "";
  const styles = new Map<string, string>();
  for (const chunk of (existing ?? "").split(";")) {
    const idx = chunk.indexOf(":");
    if (idx > 0) styles.set(chunk.slice(0, idx).trim().toLowerCase(), chunk.slice(idx + 1).trim());
  }
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const cssKey = STYLE_KEYS[key];
    if (!cssKey || raw === undefined || raw === null) continue;
    const text = String(raw).trim().slice(0, 200);
    if (!text) continue;
    if (text.includes("</style") || /javascript\s*:/i.test(text) || /expression\s*\(/i.test(text)) continue;
    styles.set(cssKey, text);
  }
  return [...styles.entries()].map(([key, val]) => `${key}: ${val}`).join("; ");
}

function setText(element: HtmlElement, value: string) {
  element.childNodes = [
    {
      nodeName: "#text",
      value,
      parentNode: element,
    },
  ];
}

export function applyFreeformPatches(html: string, patches: FreeformPatch[] | undefined | null): string {
  if (!patches?.length) return html;
  const fragment = parseFragment(html) as any;
  const byId = new Map<string, HtmlElement>();
  walk(fragment, (element) => {
    const id = getAttr(element, "data-lt-id");
    if (id) byId.set(id, element);
  });

  for (const patch of patches) {
    if (patch.field === "palette") continue;
    const element = byId.get(patch.nodeId);
    if (!element) continue;
    if (patch.field === "text") {
      setText(element, String(patch.value ?? ""));
    } else if (patch.field === "image") {
      const value = patch.value as { src?: unknown; alt?: unknown } | string | null;
      const raw = typeof value === "string" ? value : value && typeof value === "object" ? value.src : null;
      if (typeof raw === "string") {
        const safe = sanitizeUrl(raw, "image");
        if (safe) setAttr(element, "src", safe);
      }
      if (value && typeof value === "object" && typeof value.alt === "string") {
        setAttr(element, "alt", value.alt.slice(0, 300));
      }
    } else if (patch.field === "video") {
      const value =
        typeof patch.value === "string"
          ? patch.value
          : patch.value && typeof patch.value === "object" && typeof (patch.value as { src?: unknown }).src === "string"
            ? (patch.value as { src: string }).src
            : null;
      if (typeof value === "string") {
        const safe = sanitizeUrl(value, "video");
        if (safe) {
          setAttr(element, "src", normalizeVideoSource(element, safe));
          if (element.tagName === "video") {
            element.childNodes = (element.childNodes ?? []).filter((child: any) => child.tagName !== "source");
          }
        }
      }
    } else if (patch.field === "form") {
      let action = "";
      let integration = "";
      let offerId = "";
      if (typeof patch.value === "string") {
        action = patch.value.trim();
      } else if (patch.value && typeof patch.value === "object") {
        const value = patch.value as { action?: unknown; integration?: unknown; offerId?: unknown };
        if (typeof value.action === "string") action = value.action.trim();
        if (value.integration === "adcombo") integration = "adcombo";
        if (typeof value.offerId === "string") offerId = value.offerId.trim();
      }
      if (!integration && (action === ADCOMBO_ORDER_ACTION || action.startsWith(`${ADCOMBO_ORDER_ACTION}?`))) {
        integration = "adcombo";
      }
      if (integration === "adcombo" && !offerId && action.includes("?")) {
        const query = action.slice(action.indexOf("?") + 1);
        const match = /(?:^|&)offer=([^&]+)/.exec(query);
        if (match?.[1]) offerId = decodeURIComponent(match[1]);
      }
      if (integration === "adcombo") {
        const safeOffer = /^[0-9a-fA-F-]{36}$/.test(offerId) ? offerId : "";
        const targetAction = safeOffer
          ? `${ADCOMBO_ORDER_ACTION}?offer=${encodeURIComponent(safeOffer)}`
          : ADCOMBO_ORDER_ACTION;
        setAttr(element, "action", targetAction);
        setAttr(element, "data-lt-integration", "adcombo");
        if (safeOffer) setAttr(element, "data-lt-adcombo-offer", safeOffer);
        else removeAttr(element, "data-lt-adcombo-offer");
        removeAttr(element, "data-lt-scroll");
      } else if (!action) {
        removeAttr(element, "action");
        removeAttr(element, "data-lt-scroll");
        removeAttr(element, "data-lt-integration");
        removeAttr(element, "data-lt-adcombo-offer");
      } else {
        const safe = sanitizeUrl(action, "form");
        if (safe !== null) {
          if (safe) setAttr(element, "action", safe);
          else removeAttr(element, "action");
          if (safe.startsWith("#")) setAttr(element, "data-lt-scroll", "true");
          else removeAttr(element, "data-lt-scroll");
          removeAttr(element, "data-lt-integration");
          removeAttr(element, "data-lt-adcombo-offer");
        }
      }
    } else if (patch.field === "link") {
      let raw: unknown;
      let text: unknown;
      if (typeof patch.value === "string") {
        raw = patch.value;
      } else if (patch.value && typeof patch.value === "object") {
        const value = patch.value as { href?: unknown; text?: unknown };
        raw = value.href;
        text = value.text;
      }
      if (typeof raw === "string") {
        const safe = sanitizeUrl(raw, "link");
        if (safe !== null) {
          if (element.tagName === "a") setAttr(element, "href", safe);
          else if (safe) setAttr(element, "data-lt-href", safe);
          else removeAttr(element, "data-lt-href");
          if (typeof text === "string") setText(element, text);
        }
      }
    } else if (patch.field === "style") {
      const nextStyle = mergeStyle(getAttr(element, "style"), patch.value);
      if (nextStyle) setAttr(element, "style", nextStyle);
      else removeAttr(element, "style");
    }
  }

  return serialize(fragment);
}

export function validateFreeformPayload(input: {
  html: unknown;
  css: unknown;
  js: unknown;
}): { html: string; css: string; js: string } {
  if (typeof input.html !== "string" || !input.html.trim()) {
    throw new ValidationError("La landing libre no contiene HTML");
  }
  const html = input.html;
  const css = typeof input.css === "string" ? input.css : "";
  const js = typeof input.js === "string" ? input.js : "";
  if (html.length > 500_000) throw new ValidationError("HTML demasiado grande");
  if (css.length > 250_000) throw new ValidationError("CSS demasiado grande");
  if (js.length > 250_000) throw new ValidationError("JS demasiado grande");
  if (/<script\b/i.test(html)) throw new ValidationError("El HTML no puede contener etiquetas script");
  if (/<\/style/i.test(css)) throw new ValidationError("CSS no válido");
  if (/<\/script/i.test(js)) throw new ValidationError("JS no válido");
  if (/javascript\s*:/i.test(html) || /javascript\s*:/i.test(css) || /javascript\s*:/i.test(js)) {
    throw new ValidationError("URL javascript: no permitida");
  }
  return { html, css, js };
}

export function materializeFreeformArtifact(
  artifact: { html: string; css: string; js: string },
  patches?: FreeformPatch[] | null,
) {
  const palette = collectPaletteOverrides(patches);
  return {
    html: replaceColorsInText(applyFreeformPatches(artifact.html, patches), palette),
    css: replaceColorsInText(artifact.css, palette),
    js: artifact.js,
  };
}

export interface FreeformRenderContext {
  funnelId?: string;
  stepId?: string | null;
  adcomboEndpoint?: string;
  nextStepUrl?: string;
}

export function renderFreeformDocument(
  artifact: { html: string; css: string; js: string; manifest?: FreeformManifest },
  patches?: FreeformPatch[] | null,
  context: FreeformRenderContext = {},
) {
  const { html, css } = materializeFreeformArtifact(artifact, patches);
  const title = artifact.manifest?.meta.title ?? "";
  const description = artifact.manifest?.meta.description ?? "";
  const adcomboConfigJson = JSON.stringify({
    endpoint: context.adcomboEndpoint ?? ADCOMBO_ORDER_ACTION,
    funnelId: context.funnelId ?? "",
    stepId: context.stepId ?? "",
    nextStepUrl: context.nextStepUrl ?? "",
  }).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}" />
<style>${css}</style>
</head>
<body>
${html}
<script>${artifact.js}</script>
<script>
(function () {
  var adcomboConfig = ${adcomboConfigJson};
  function scrollToAnchor(value) {
    if (!value || value.charAt(0) !== '#') return false;
    var target = document.getElementById(value.slice(1));
    if (!target) return false;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    return true;
  }
  function findStatus(form) {
    var status = form.querySelector('[data-lt-status]');
    if (!status) {
      status = document.createElement('div');
      status.setAttribute('data-lt-status', '');
      status.setAttribute('role', 'status');
      status.style.marginTop = '12px';
      status.style.fontSize = '14px';
      status.style.lineHeight = '1.4';
      form.appendChild(status);
    }
    return status;
  }
  function setStatus(form, message, tone) {
    var status = findStatus(form);
    status.textContent = message;
    status.style.color = tone === 'error' ? '#f87171' : tone === 'success' ? '#34d399' : '#94a3b8';
  }
  function collectFormPayload(form) {
    var payload = {};
    var data = new FormData(form);
    data.forEach(function (value, key) {
      if (typeof value === 'string' && value !== '') payload[key] = value;
    });
    var params = new URLSearchParams(window.location.search);
    var keys = ['click_id', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
    keys.forEach(function (key) {
      if (!payload[key] && params.get(key)) payload[key] = params.get(key);
    });
    if (!payload.click_id) {
      var cid = params.get('click_id') || params.get('sub1') || params.get('sub_id');
      if (cid) payload.click_id = cid;
    }
    payload.funnelId = adcomboConfig.funnelId;
    if (adcomboConfig.stepId) payload.stepId = adcomboConfig.stepId;
    var offerId = form.getAttribute('data-lt-adcombo-offer') || '';
    if (!offerId) {
      var formAction = form.getAttribute('action') || '';
      try {
        var actionUrl = new URL(formAction, window.location.origin);
        offerId = actionUrl.searchParams.get('offer') || '';
      } catch (error) {
        offerId = '';
      }
    }
    if (offerId) payload.offerId = offerId;
    payload.base_url = window.location.href;
    if (document.referrer) payload.referrer = document.referrer;
    if (!payload.website) payload.website = '';
    return payload;
  }
  function submitAdcombo(form) {
    if (!adcomboConfig.funnelId) {
      setStatus(form, 'El formulario no está vinculado a un funnel publicado.', 'error');
      return;
    }
    if (form.dataset.ltSubmitting === 'true') return;
    var phone = form.elements && form.elements.phone ? form.elements.phone.value : '';
    var digits = String(phone || '').replace(/\\D/g, '');
    if (digits.length < 6) {
      setStatus(form, 'Introduce un número de teléfono válido.', 'error');
      return;
    }
    var payload = collectFormPayload(form);
    var submit = form.querySelector('button[type="submit"], button:not([type])');
    var originalLabel = submit ? submit.textContent : '';
    form.dataset.ltSubmitting = 'true';
    if (submit) {
      submit.disabled = true;
      submit.textContent = 'Enviando...';
    }
    setStatus(form, 'Enviando pedido...', 'info');
    fetch(adcomboConfig.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(function (response) {
        return response
          .json()
          .catch(function () { return {}; })
          .then(function (data) { return { ok: response.ok, data: data }; });
      })
      .then(function (result) {
        if (result.ok && result.data && result.data.ok) {
          var message = result.data.isDouble
            ? 'Ya teníamos registrado tu pedido. Te contactaremos pronto.'
            : 'Pedido recibido. Te contactaremos pronto.';
          setStatus(form, message, 'success');
          form.reset();
          if (adcomboConfig.nextStepUrl) {
            setTimeout(function () {
              window.location.href = adcomboConfig.nextStepUrl;
            }, 350);
          }
        } else {
          setStatus(
            form,
            (result.data && result.data.message) || 'No pudimos enviar tu pedido. Intenta de nuevo.',
            'error',
          );
        }
      })
      .catch(function () {
        setStatus(form, 'No pudimos enviar tu pedido. Revisa tu conexión e intenta de nuevo.', 'error');
      })
      .then(function () {
        form.dataset.ltSubmitting = 'false';
        if (submit) {
          submit.disabled = false;
          submit.textContent = originalLabel;
        }
      });
  }
  document.addEventListener('click', function (event) {
    var target = event.target && event.target.closest ? event.target.closest('[data-lt-href], a[href^="#"]') : null;
    if (!target) return;
    var custom = target.getAttribute('data-lt-href');
    var href = custom !== null ? custom : target.getAttribute('href') || '';
    if (!href) return;
    if (href.charAt(0) === '#') {
      if (scrollToAnchor(href)) event.preventDefault();
    } else if (custom !== null) {
      event.preventDefault();
      window.location.href = href;
    }
  }, true);
  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!form || !form.getAttribute) return;
    if (form.getAttribute('data-lt-integration') === 'adcombo') {
      event.preventDefault();
      submitAdcombo(form);
      return;
    }
    var action = form.getAttribute('action') || '';
    var shouldScroll = form.hasAttribute('data-lt-scroll') || action.charAt(0) === '#';
    if (!shouldScroll) return;
    event.preventDefault();
    scrollToAnchor(action);
  }, true);
})();
</script>
</body>
</html>`;
}

export type FreeformBlockOperation =
  | { type: "insert"; targetBlockId: string; position: "before" | "after"; blockHtml: string }
  | { type: "replace"; targetBlockId: string; blockHtml: string }
  | { type: "duplicate"; blockId: string }
  | { type: "delete"; blockId: string }
  | { type: "move"; blockId: string; direction: "up" | "down" };

export interface FreeformBlockContext {
  id: string;
  type: string;
  label: string;
  anchorId: string;
  html: string;
}

function findBlockElement(fragment: any, blockId: string) {
  return (
    collect(
      fragment,
      (element) =>
        hasAttr(element, "data-lt-block") && getAttr(element, "data-lt-id") === blockId,
    )[0] ?? null
  );
}

function adoptNode(node: any, parent: any) {
  node.parentNode = parent;
  for (const child of node.childNodes ?? []) adoptNode(child, node);
}

function collectIdentifiers(fragment: any) {
  const ltIds = new Set<string>();
  const domIds = new Set<string>();
  walk(fragment, (element) => {
    const ltId = getAttr(element, "data-lt-id");
    if (ltId) ltIds.add(ltId);
    const domId = getAttr(element, "id");
    if (domId) domIds.add(domId);
  });
  return { ltIds, domIds };
}

function claimId(base: string, used: Set<string>, suffix = "new") {
  const root = base.trim() || "id";
  let candidate = root;
  if (used.has(candidate)) {
    let index = 1;
    do {
      candidate = `${root}-${suffix}${index > 1 ? `-${index}` : ""}`;
      index += 1;
    } while (used.has(candidate));
  }
  used.add(candidate);
  return candidate;
}

function normalizeGeneratedBlock(
  root: HtmlElement,
  identifiers: { ltIds: Set<string>; domIds: Set<string> },
  options: {
    rootId?: string;
    rootAnchorId?: string;
    rootType?: string;
    rootLabel?: string;
    idSuffix?: string;
  } = {},
) {
  const suffix = options.idSuffix ?? "new";
  setAttr(root, "data-lt-block", "");

  let rootId: string;
  if (options.rootId) {
    rootId = options.rootId;
    identifiers.ltIds.add(rootId);
  } else {
    const existing = getAttr(root, "data-lt-id") ?? "nueva-seccion";
    rootId = claimId(existing, identifiers.ltIds, suffix);
  }
  setAttr(root, "data-lt-id", rootId);

  const type = options.rootType ?? getAttr(root, "data-lt-type") ?? "custom";
  setAttr(root, "data-lt-type", type);
  if (options.rootLabel) setAttr(root, "data-lt-label", options.rootLabel);

  if (options.rootAnchorId) {
    identifiers.domIds.add(options.rootAnchorId);
    setAttr(root, "id", options.rootAnchorId);
  } else {
    const existingAnchor = getAttr(root, "id") ?? rootId;
    const anchor = claimId(existingAnchor, identifiers.domIds, suffix);
    setAttr(root, "id", anchor);
  }

  walk(root, (element) => {
    if (element === root) return;
    const existing = getAttr(element, "data-lt-id");
    if (existing) {
      setAttr(element, "data-lt-id", claimId(existing, identifiers.ltIds, suffix));
    }
    const domId = getAttr(element, "id");
    if (domId) {
      setAttr(element, "id", claimId(domId, identifiers.domIds, suffix));
    }
  });
  return root;
}

function parseSingleGeneratedRoot(blockHtml: string, parent: any) {
  const parsed = parseFragment(blockHtml) as any;
  const roots = (parsed.childNodes ?? []).filter((node: any) => isElement(node));
  if (roots.length !== 1) {
    throw new ValidationError("La IA debe devolver una sola sección HTML por bloque");
  }
  const root = roots[0] as HtmlElement;
  adoptNode(root, parent);
  return root;
}

function replaceInternalAnchorReferences(root: HtmlElement, oldAnchor: string, newAnchor: string) {
  if (!oldAnchor || oldAnchor === newAnchor) return;
  const from = `#${oldAnchor}`;
  const to = `#${newAnchor}`;
  walk(root, (element) => {
    for (const attrName of ["href", "action"]) {
      const value = getAttr(element, attrName);
      if (!value) continue;
      if (value === from) setAttr(element, attrName, to);
      else if (value.startsWith(`${from}-`)) {
        setAttr(element, attrName, `${to}${value.slice(from.length)}`);
      }
    }
  });
}

export function getFreeformBlockContext(html: string, blockId: string): FreeformBlockContext {
  const fragment = parseFragment(html) as any;
  const block = findBlockElement(fragment, blockId);
  if (!block) throw new ValidationError("El bloque indicado no existe en la landing");
  return {
    id: blockId,
    type: getAttr(block, "data-lt-type") ?? "section",
    label: getAttr(block, "data-lt-label") ?? blockId,
    anchorId: getAttr(block, "id") ?? "",
    html: serializeOuter(block as any),
  };
}

export function applyFreeformBlockOperation(
  html: string,
  operation: FreeformBlockOperation,
): { html: string; blockId: string | null } {
  const fragment = parseFragment(html) as any;
  const blocks = collect(fragment, (element) => hasAttr(element, "data-lt-block"));
  if (!blocks.length) throw new ValidationError("La landing libre no contiene bloques detectables");

  if (operation.type === "insert") {
    const target = findBlockElement(fragment, operation.targetBlockId);
    if (!target) throw new ValidationError("El bloque de referencia no existe");
    const parent = target.parentNode as any;
    const index = (parent.childNodes ?? []).indexOf(target);
    if (index < 0) throw new ValidationError("No se pudo localizar el bloque de referencia");
    const root = parseSingleGeneratedRoot(operation.blockHtml, parent);
    const identifiers = collectIdentifiers(fragment);
    const normalized = normalizeGeneratedBlock(root, identifiers);
    parent.childNodes.splice(operation.position === "before" ? index : index + 1, 0, normalized);
    return { html: serialize(fragment), blockId: getAttr(normalized, "data-lt-id") ?? null };
  }

  if (operation.type === "replace") {
    const target = findBlockElement(fragment, operation.targetBlockId);
    if (!target) throw new ValidationError("El bloque a mejorar no existe");
    const parent = target.parentNode as any;
    const index = (parent.childNodes ?? []).indexOf(target);
    if (index < 0) throw new ValidationError("No se pudo localizar el bloque a mejorar");
    const previousType = getAttr(target, "data-lt-type");
    const previousAnchor = getAttr(target, "id");
    const previousLabel = getAttr(target, "data-lt-label");
    parent.childNodes.splice(index, 1);
    const root = parseSingleGeneratedRoot(operation.blockHtml, parent);
    const identifiers = collectIdentifiers(fragment);
    const normalized = normalizeGeneratedBlock(root, identifiers, {
      rootId: operation.targetBlockId,
      ...(previousAnchor ? { rootAnchorId: previousAnchor } : {}),
      ...(previousType ? { rootType: previousType } : {}),
      ...(previousLabel ? { rootLabel: previousLabel } : {}),
    });
    parent.childNodes.splice(index, 0, normalized);
    return { html: serialize(fragment), blockId: operation.targetBlockId };
  }

  if (operation.type === "duplicate") {
    const target = findBlockElement(fragment, operation.blockId);
    if (!target) throw new ValidationError("El bloque a duplicar no existe");
    const parent = target.parentNode as any;
    const oldAnchor = getAttr(target, "id") ?? "";
    const oldLabel = getAttr(target, "data-lt-label") ?? "";
    const cloned = parseSingleGeneratedRoot(serializeOuter(target as any), parent);
    const identifiers = collectIdentifiers(fragment);
    const normalized = normalizeGeneratedBlock(cloned, identifiers, {
      idSuffix: "copy",
      ...(oldLabel ? { rootLabel: `${oldLabel} (copia)` } : {}),
    });
    const newAnchor = getAttr(normalized, "id") ?? "";
    replaceInternalAnchorReferences(normalized, oldAnchor, newAnchor);
    const index = (parent.childNodes ?? []).indexOf(target);
    parent.childNodes.splice(index + 1, 0, normalized);
    return { html: serialize(fragment), blockId: getAttr(normalized, "data-lt-id") ?? null };
  }

  if (operation.type === "delete") {
    const target = findBlockElement(fragment, operation.blockId);
    if (!target) throw new ValidationError("El bloque a eliminar no existe");
    const parent = target.parentNode as any;
    parent.childNodes = (parent.childNodes ?? []).filter((node: any) => node !== target);
    const remaining = collect(fragment, (element) => hasAttr(element, "data-lt-block"));
    if (!remaining.length) throw new ValidationError("La landing debe conservar al menos un bloque");
    return { html: serialize(fragment), blockId: null };
  }

  if (operation.type === "move") {
    const allBlocks = collect(fragment, (element) => hasAttr(element, "data-lt-block"));
    const index = allBlocks.findIndex((block) => getAttr(block, "data-lt-id") === operation.blockId);
    if (index < 0) throw new ValidationError("El bloque a mover no existe");
    const targetIndex = operation.direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0) throw new ValidationError("El bloque ya está al inicio");
    if (targetIndex >= allBlocks.length) throw new ValidationError("El bloque ya está al final");
    const current = allBlocks[index]!;
    const neighbor = allBlocks[targetIndex]!;
    const currentParent = current.parentNode as any;
    const neighborParent = neighbor.parentNode as any;
    if (currentParent === neighborParent) {
      const currentIndex = currentParent.childNodes.indexOf(current);
      const neighborIndex = currentParent.childNodes.indexOf(neighbor);
      currentParent.childNodes[currentIndex] = neighbor;
      currentParent.childNodes[neighborIndex] = current;
    } else {
      currentParent.childNodes.splice(currentParent.childNodes.indexOf(current), 1);
      const neighborIndex = neighborParent.childNodes.indexOf(neighbor);
      neighborParent.childNodes.splice(
        operation.direction === "down" ? neighborIndex + 1 : neighborIndex,
        0,
        current,
      );
      current.parentNode = neighborParent;
    }
    return { html: serialize(fragment), blockId: operation.blockId };
  }

  throw new ValidationError("Operación de bloque no soportada");
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
