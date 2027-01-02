import { Eye, Monitor, Smartphone, Tablet, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { CornerMarks } from "@/components/ui/corner-marks";
import type { FreeformArtifact, FreeformPatch } from "@/lib/api/types";

type ParsedColor = { r: number; g: number; b: number; a: number };

const COLOR_TOKEN_RE =
  /rgba?\([^)]*\)|hsla?\([^)]*\)|#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![0-9a-f])/gi;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = ((((h % 360) + 360) % 360) / 360);
  const sat = clamp(s, 0, 1);
  const light = clamp(l, 0, 1);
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
      const r = Number.parseInt((hex[0] ?? "0") + (hex[0] ?? "0"), 16);
      const g = Number.parseInt((hex[1] ?? "0") + (hex[1] ?? "0"), 16);
      const b = Number.parseInt((hex[2] ?? "0") + (hex[2] ?? "0"), 16);
      const a = hex.length === 4 ? Number.parseInt((hex[3] ?? "f") + (hex[3] ?? "f"), 16) / 255 : 1;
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
      raw.includes("%")
        ? clamp(Number.parseFloat(raw) * 2.55, 0, 255)
        : clamp(Number.parseFloat(raw), 0, 255);
    const alpha = (raw: string | undefined) => {
      if (raw === undefined) return 1;
      return raw.includes("%")
        ? clamp(Number.parseFloat(raw) / 100, 0, 1)
        : clamp(Number.parseFloat(raw), 0, 1);
    };
    const r = channel(rgb[1] ?? "0");
    const g = channel(rgb[2] ?? "0");
    const b = channel(rgb[3] ?? "0");
    const a = alpha(rgb[4]);
    if ([r, g, b, a].some((value) => Number.isNaN(value))) return null;
    return { r, g, b, a };
  }
  const hsl = /^hsla?\(\s*([+-]?[\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(
    text,
  );
  if (hsl) {
    const h = Number.parseFloat(hsl[1] ?? "0");
    const s = Number.parseFloat(hsl[2] ?? "0") / 100;
    const l = Number.parseFloat(hsl[3] ?? "0") / 100;
    const rawAlpha = hsl[4];
    const a =
      rawAlpha === undefined
        ? 1
        : rawAlpha.includes("%")
          ? clamp(Number.parseFloat(rawAlpha) / 100, 0, 1)
          : clamp(Number.parseFloat(rawAlpha), 0, 1);
    if ([h, s, l, a].some((value) => Number.isNaN(value))) return null;
    const [r, g, b] = hslToRgb(h, s, l);
    return { r, g, b, a };
  }
  return null;
}

function colorToHex(color: ParsedColor) {
  const part = (value: number) =>
    Math.round(clamp(value, 0, 255))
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

function collectPaletteOverrides(patches: FreeformPatch[]) {
  const overrides: Record<string, string> = {};
  for (const patch of patches) {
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

function applyHtmlPatches(html: string, patches: FreeformPatch[]) {
  if (!patches.length) return html;
  const template = document.createElement("template");
  template.innerHTML = html;
  const root = template.content;
  const byId = new Map<string, Element>();
  root.querySelectorAll("[data-lt-id]").forEach((element) => {
    const id = element.getAttribute("data-lt-id");
    if (id) byId.set(id, element);
  });

  for (const patch of patches) {
    if (patch.field === "palette") continue;
    const element = byId.get(patch.nodeId);
    if (!element) continue;
    if (patch.field === "text") {
      element.textContent = patch.value == null ? "" : String(patch.value);
    } else if (patch.field === "image") {
      if (typeof patch.value === "string") {
        element.setAttribute("src", patch.value);
      } else if (patch.value && typeof patch.value === "object") {
        const value = patch.value as { src?: unknown; alt?: unknown };
        if (typeof value.src === "string") element.setAttribute("src", value.src);
        if (typeof value.alt === "string") element.setAttribute("alt", value.alt);
      }
    } else if (patch.field === "video") {
      const src =
        typeof patch.value === "string"
          ? patch.value
          : patch.value &&
              typeof patch.value === "object" &&
              typeof (patch.value as { src?: unknown }).src === "string"
            ? (patch.value as { src: string }).src
            : null;
      if (src !== null) {
        if (src) {
          element.setAttribute("src", src);
          if (element.tagName === "VIDEO") {
            element.querySelectorAll("source").forEach((child) => child.remove());
          }
        } else {
          element.removeAttribute("src");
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
      if (
        !integration &&
        (action === "/api/public/adcombo/orders" || action.startsWith("/api/public/adcombo/orders?"))
      ) {
        integration = "adcombo";
      }
      if (integration === "adcombo" && !offerId && action.includes("?")) {
        try {
          offerId =
            new URL(action, "https://local.invalid").searchParams.get("offer") ?? "";
        } catch {
          offerId = "";
        }
      }
      if (integration === "adcombo") {
        const safeOffer = /^[0-9a-fA-F-]{36}$/.test(offerId) ? offerId : "";
        const targetAction = safeOffer
          ? `/api/public/adcombo/orders?offer=${encodeURIComponent(safeOffer)}`
          : "/api/public/adcombo/orders";
        element.setAttribute("action", targetAction);
        element.setAttribute("data-lt-integration", "adcombo");
        if (safeOffer) element.setAttribute("data-lt-adcombo-offer", safeOffer);
        else element.removeAttribute("data-lt-adcombo-offer");
        element.removeAttribute("data-lt-scroll");
      } else if (action) {
        element.removeAttribute("data-lt-integration");
        element.removeAttribute("data-lt-adcombo-offer");
        element.setAttribute("action", action);
        if (action.startsWith("#")) element.setAttribute("data-lt-scroll", "true");
        else element.removeAttribute("data-lt-scroll");
      } else {
        element.removeAttribute("action");
        element.removeAttribute("data-lt-scroll");
        element.removeAttribute("data-lt-integration");
        element.removeAttribute("data-lt-adcombo-offer");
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
        if (element.tagName === "A") element.setAttribute("href", raw);
        else if (raw) element.setAttribute("data-lt-href", raw);
        else element.removeAttribute("data-lt-href");
        if (typeof text === "string") element.textContent = text;
      }
    } else if (patch.field === "style" && patch.value && typeof patch.value === "object") {
      const style = (element as HTMLElement).style;
      if (style) {
        for (const [key, value] of Object.entries(patch.value as Record<string, unknown>)) {
          if (value === "" || value === null || value === undefined) continue;
          const cssKey = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
          style.setProperty(cssKey, String(value));
        }
      }
    }
  }

  const wrapper = document.createElement("div");
  wrapper.appendChild(root);
  return wrapper.innerHTML;
}

const PREVIEW_INTERACTIONS = String.raw`
(function () {
  // Solo desplaza el documento del iframe de vista previa; scrollIntoView
  // propagaria el scroll al modal y a la pagina del builder.
  function scrollToAnchor(value) {
    if (!value || value.charAt(0) !== '#') return false;
    var target = document.getElementById(value.slice(1));
    if (!target) return false;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var rect = target.getBoundingClientRect();
    var offset = window.pageYOffset || document.documentElement.scrollTop || 0;
    var top = Math.max(0, rect.top + offset - 16);
    try {
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
    } catch (error) {
      window.scrollTo(0, top);
    }
    return true;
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
      var status = form.querySelector('[data-lt-status]');
      if (!status) {
        status = document.createElement('div');
        status.setAttribute('data-lt-status', '');
        status.setAttribute('role', 'status');
        status.style.marginTop = '12px';
        status.style.fontSize = '14px';
        status.style.color = '#34d399';
        form.appendChild(status);
      }
      status.textContent = 'Vista previa: el pedido se enviará a Adcombo al publicar la landing.';
      return;
    }
    var action = form.getAttribute('action') || '';
    var shouldScroll = form.hasAttribute('data-lt-scroll') || action.charAt(0) === '#';
    if (!shouldScroll) return;
    event.preventDefault();
    scrollToAnchor(action);
  }, true);
})();
`;

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function buildFreeformPreviewDocument(artifact: FreeformArtifact, patches: FreeformPatch[]) {
  const palette = collectPaletteOverrides(patches);
  const html = replaceColorsInText(applyHtmlPatches(artifact.html, patches), palette);
  const css = replaceColorsInText(artifact.css, palette);
  const title = artifact.manifest.meta.title || "";
  const description = artifact.manifest.meta.description || "";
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
<script>${PREVIEW_INTERACTIONS}</script>
</body>
</html>`;
}

export function FreeformPreviewModal({
  open,
  onClose,
  artifact,
  patches,
  title,
}: {
  open: boolean;
  onClose: () => void;
  artifact: FreeformArtifact | null | undefined;
  patches: FreeformPatch[];
  title: string;
}) {
  const [device, setDevice] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const srcDoc = useMemo(
    () => (open && artifact ? buildFreeformPreviewDocument(artifact, patches) : ""),
    [open, artifact, patches],
  );

  if (!open || !artifact) return null;

  const width =
    device === "mobile" ? "390px" : device === "tablet" ? "820px" : "min(100%, 1440px)";

  return createPortal(
    <div className="darkroom fixed inset-0 z-[90] flex flex-col bg-bg">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-bg px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Eye className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <p className="flex items-center gap-2.5">
              <span className="font-display text-xl leading-none text-text">Vista previa</span>
              <span className="rounded-[4px] border border-border bg-surface px-2 py-0.5 font-mono text-[11px] leading-4 text-muted">
                En vivo
              </span>
            </p>
            <p className="mt-1 truncate font-mono text-xs leading-none text-subtle">
              {title || "Landing generada"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-control border border-border bg-surface p-0.5">
            {(
              [
                ["desktop", "Desktop", Monitor],
                ["tablet", "Tablet", Tablet],
                ["mobile", "Móvil", Smartphone],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                aria-label={label}
                aria-pressed={device === id}
                className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                  device === id
                    ? "bg-primary text-on-primary"
                    : "text-muted hover:text-text"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vista previa"
            className="grid h-9 w-9 place-items-center rounded-control border border-border bg-surface text-muted transition-colors duration-150 hover:border-text hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 justify-center overflow-auto bg-bg p-4 sm:p-6">
        <div
          className="relative h-full shrink-0"
          style={{ width }}
        >
          <CornerMarks className="-inset-1.5" />
          <iframe
            title="Vista previa de la landing"
            sandbox="allow-scripts allow-forms"
            srcDoc={srcDoc}
            className="block h-full min-h-[560px] w-full border-0 bg-white"
            style={{ minHeight: "560px" }}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
