import { createElement } from "react";

import type { FunnelStep } from "@/lib/api/types";
import { exportFontIds, googleFontsUrl } from "@/render/fonts";
import { PageRenderer } from "@/render/page-renderer";
import landingCss from "@/styles/landing.css?inline";
import runtimeJs from "./runtime.js?raw";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "landing";
}

export async function exportLanding(step: FunnelStep) {
  const [{ renderToStaticMarkup }, { default: JSZip }] = await Promise.all([
    import("react-dom/server"),
    import("jszip"),
  ]);

  const markup = renderToStaticMarkup(
    createElement(PageRenderer, { step, mode: "static" }),
  );

  const title = escapeHtml(step.name || "Landing Levertools");
  const description = escapeHtml(
    step.blocks.find((block) => block.type === "hero")?.props.subtitle?.toString() ??
      "Landing creada con Levertools",
  );

  const fontIds = Array.from(
    new Set([
      ...(step.fontFamily ? [step.fontFamily] : []),
      ...exportFontIds(step.themeId, step.blocks),
    ]),
  );
  const fontLinks = fontIds.length
    ? `
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="${googleFontsUrl(fontIds)}" />`
    : "";

  const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="${description}" />
    <title>${title}</title>${fontLinks}
    <link rel="stylesheet" href="./styles.css" />
  </head>
  <body class="lp-export-body">
    ${markup}
    <script defer src="./runtime.js"></script>
  </body>
</html>
`;

  const zip = new JSZip();
  zip.file("index.html", html);
  zip.file("styles.css", landingCss);
  zip.file("runtime.js", runtimeJs);
  zip.file("schema.json", JSON.stringify(step, null, 2));

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${slugify(step.name)}.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
