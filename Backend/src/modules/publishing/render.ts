import sanitizeHtml from "sanitize-html";

export function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function sanitizeRich(value: unknown) {
  return sanitizeHtml(String(value ?? ""), {
    allowedTags: ["b", "strong", "i", "em", "s", "del", "u", "span", "font", "br", "a"],
    allowedAttributes: { a: ["href", "target", "rel", "title"], span: ["style"], font: ["style"] },
    allowedSchemes: ["https"],
    allowProtocolRelative: false,
  });
}

export function safeUrl(value: unknown) {
  const text = String(value ?? "#");
  if (text.startsWith("#") || text.startsWith("/")) return text;
  try {
    const url = new URL(text);
    return url.protocol === "https:" ? text : "#";
  } catch {
    return "#";
  }
}

export function safeImageUrl(value: unknown) {
  const text = String(value ?? "");
  if (text.startsWith("https://") || text.startsWith("data:image/")) return text;
  return "";
}

export interface BlockRenderContext {
  funnelId?: string | undefined;
  stepId?: string | undefined;
  apiBaseUrl?: string | undefined;
}

export function renderBlocks(blocks: unknown[], context?: BlockRenderContext): string {
  return blocks
    .map((raw) => renderBlock(raw as Record<string, unknown>, context))
    .join("");
}

export function renderBlock(block: Record<string, unknown>, context?: BlockRenderContext): string {
  const type = String(block.type ?? "");
  const props = (block.props ?? {}) as Record<string, unknown>;
  const children = Array.isArray(block.children) ? renderBlocks(block.children, context) : "";
  switch (type) {
    case "hero":
      return `<section class="hero"><p class="kicker">${sanitizeRich(props.kicker)}</p><h1>${sanitizeRich(
        props.title,
      )}</h1><p class="subtitle">${sanitizeRich(props.subtitle)}</p>${
        props.cta
          ? `<a class="button" href="${escapeHtml(safeUrl(props.url))}">${sanitizeRich(props.cta)}</a>`
          : ""
      }</section>`;
    case "section":
    case "columns":
    case "feature-grid":
      return `<section class="section ${type}">${children}</section>`;
    case "headline":
      return `<h2>${sanitizeRich(props.title)}</h2>`;
    case "text":
      return `<p>${sanitizeRich(props.text)}</p>`;
    case "link":
      return `<a href="${escapeHtml(safeUrl(props.url))}">${sanitizeRich(props.label ?? props.text)}</a>`;
    case "button":
      return `<a class="button" href="${escapeHtml(safeUrl(props.url))}">${sanitizeRich(
        props.label ?? props.cta,
      )}</a>`;
    case "image": {
      const src = safeImageUrl(props.src ?? props.url);
      return src
        ? `<figure><img src="${escapeHtml(src)}" alt="${escapeHtml(props.alt ?? props.label ?? "")}" /></figure>`
        : `<div class="placeholder">${escapeHtml(props.label ?? "Imagen")}</div>`;
    }
    case "video": {
      const url = String(props.url ?? "");
      const embed = url.includes("youtube.com") || url.includes("youtu.be") || url.includes("vimeo.com");
      return embed
        ? `<div class="video"><iframe src="${escapeHtml(safeUrl(url))}" title="${escapeHtml(
            props.title ?? "Video",
          )}" loading="lazy" allowfullscreen></iframe></div>`
        : `<div class="video"><video controls src="${escapeHtml(safeUrl(url))}"></video></div>`;
    }
    case "card":
      return `<article class="card"><h3>${sanitizeRich(props.title)}</h3><p>${sanitizeRich(
        props.text,
      )}</p>${props.cta ? `<a href="${escapeHtml(safeUrl(props.url))}">${sanitizeRich(props.cta)}</a>` : ""}</article>`;
    case "testimonial":
      return `<blockquote><p>${sanitizeRich(props.quote)}</p><footer>${sanitizeRich(props.author)}</footer></blockquote>`;
    case "logo-cloud": {
      const items = Array.isArray(props.items) ? props.items : [];
      return `<div class="logos">${items
        .map((item) => `<span>${sanitizeRich((item as Record<string, unknown>).name)}</span>`)
        .join("")}</div>`;
    }
    case "pricing":
      return `<div class="pricing"><h3>${sanitizeRich(props.title)}</h3><p class="price">${sanitizeRich(
        props.price,
      )}</p><p class="note">${sanitizeRich(props.note)}</p>${
        props.cta
          ? `<a class="button" href="${escapeHtml(safeUrl(props.url))}">${sanitizeRich(props.cta)}</a>`
          : ""
      }</div>`;
    case "faq": {
      const items = Array.isArray(props.items) ? props.items : [];
      return `<section class="faq"><h2>${sanitizeRich(props.title)}</h2>${items
        .map((item) => {
          const entry = item as Record<string, unknown>;
          return `<details><summary>${sanitizeRich(entry.title)}</summary><p>${sanitizeRich(entry.text)}</p></details>`;
        })
        .join("")}</section>`;
    }
    case "countdown":
      return `<div class="countdown"><p>${sanitizeRich(
        props.title,
      )}</p><strong data-countdown="${escapeHtml(props.target)}"></strong></div>`;
    case "cta":
      return `<section class="cta"><h2>${sanitizeRich(props.title)}</h2><p>${sanitizeRich(
        props.text,
      )}</p>${
        props.cta
          ? `<a class="button" href="${escapeHtml(safeUrl(props.url))}">${sanitizeRich(props.cta)}</a>`
          : ""
      }</section>`;
    case "footer": {
      const links = Array.isArray(props.links) ? props.links : [];
      return `<footer class="footer"><p>${sanitizeRich(props.text)}</p>${links
        .map((link) => {
          const item = link as Record<string, unknown>;
          return `<a href="${escapeHtml(safeUrl(item.url))}">${sanitizeRich(item.label)}</a>`;
        })
        .join("")}</footer>`;
    }
    case "form": {
      const action = `${context?.apiBaseUrl ?? ""}/api/public/leads`;
      return `<form class="lead-form" data-lt-lead-form="true" method="post" action="${escapeHtml(action)}">
        <h2>${sanitizeRich(props.title ?? "Tus datos")}</h2>
        <p>${sanitizeRich(props.text)}</p>
        <input type="email" name="email" placeholder="${escapeHtml(
          props.placeholder ?? "tu@email.com",
        )}" required />
        <input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0" />
        <label><input type="checkbox" name="consent" value="true" required /> Acepto recibir información.</label>
        <button type="submit">${sanitizeRich(props.buttonLabel ?? "Enviar")}</button>
        <div data-lt-form-status role="status" aria-live="polite"></div>
      </form>`;
    }
    case "modal":
      return `<details class="modal"><summary>${sanitizeRich(
        props.label ?? "Abrir",
      )}</summary><p>${sanitizeRich(props.text)}</p></details>`;
    default:
      return "";
  }
}

export const blockPageCss = `
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,sans-serif;background:#080b12;color:#e8eef8;line-height:1.6}
main{max-width:1100px;margin:0 auto;padding:24px}.hero{padding:72px 0;text-align:center}.hero h1{font-size:clamp(2rem,6vw,4rem);line-height:1.05;margin:.4em 0}
.kicker{color:#7dd3fc;text-transform:uppercase;letter-spacing:.16em;font-size:.75rem}.subtitle{color:#9fb0c7;font-size:1.2rem}
.section{padding:32px 0}.columns,.feature-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}
.card,.pricing{border:1px solid #233047;background:#0f1622;border-radius:16px;padding:20px}.button{display:inline-block;background:#3b82f6;color:white;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700}
.faq details{border-bottom:1px solid #233047;padding:12px 0}.placeholder,.video{margin:16px 0;min-height:180px;display:grid;place-items:center;background:#0f1622;border:1px dashed #233047;border-radius:16px}
img{max-width:100%;height:auto;border-radius:16px}.lead-form{display:grid;gap:12px;max-width:520px;margin:32px auto;padding:24px;border:1px solid #233047;border-radius:16px;background:#0f1622}
.lead-form input[type=email]{padding:12px;border-radius:8px;border:1px solid #233047;background:#080b12;color:#e8eef8}.lead-form button{padding:12px;border:0;border-radius:8px;background:#3b82f6;color:white;font-weight:700}
.footer{border-top:1px solid #233047;margin-top:48px;padding:24px 0;color:#9fb0c7}.footer a{color:#7dd3fc;margin-right:16px}
[data-lt-form-status][data-error="true"]{color:#f87171}
`;

export const blockRuntimeJs = `(function () {
  var cfg = window.__LT_PAGE__ || {};
  var apiBase = cfg.apiBase || '';

  document.querySelectorAll('[data-countdown]').forEach(function (element) {
    var target = new Date(element.getAttribute('data-countdown') || '').getTime();
    if (!isFinite(target)) return;
    function tick() {
      var diff = Math.max(0, target - Date.now());
      var days = Math.floor(diff / 86400000);
      var hours = Math.floor((diff % 86400000) / 3600000);
      var minutes = Math.floor((diff % 3600000) / 60000);
      var seconds = Math.floor((diff % 60000) / 1000);
      element.textContent = days + 'd ' + hours + 'h ' + minutes + 'm ' + seconds + 's';
    }
    tick();
    window.setInterval(tick, 1000);
  });

  document.querySelectorAll('form[data-lt-lead-form="true"]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (form.dataset.ltSubmitting === 'true') return;
      var emailInput = form.querySelector('input[name="email"]');
      var consentInput = form.querySelector('input[name="consent"]');
      var websiteInput = form.querySelector('input[name="website"]');
      var status = form.querySelector('[data-lt-form-status]');
      var email = emailInput ? emailInput.value.trim() : '';
      if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
        if (status) { status.textContent = 'Revisa tu email.'; status.setAttribute('data-error', 'true'); }
        return;
      }
      if (consentInput && !consentInput.checked) {
        if (status) { status.textContent = 'Acepta recibir información para continuar.'; status.setAttribute('data-error', 'true'); }
        return;
      }
      var submit = form.querySelector('button[type="submit"]');
      var original = submit ? submit.textContent : '';
      form.dataset.ltSubmitting = 'true';
      if (submit) { submit.disabled = true; submit.textContent = 'Enviando...'; }
      if (status) { status.removeAttribute('data-error'); status.textContent = 'Enviando...'; }
      fetch(apiBase + '/api/public/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          funnelId: cfg.funnelId,
          stepId: cfg.stepId || undefined,
          email: email,
          consent: true,
          website: websiteInput ? websiteInput.value : '',
          fields: {}
        })
      })
        .then(function (response) {
          return response.json().catch(function () { return {}; }).then(function (data) {
            return { ok: response.ok, data: data };
          });
        })
        .then(function (result) {
          if (result.ok) {
            if (status) { status.removeAttribute('data-error'); status.textContent = '¡Listo! Te contactaremos pronto.'; }
            form.reset();
          } else if (status) {
            status.textContent = (result.data && result.data.message) || 'No pudimos enviar tus datos. Intenta de nuevo.';
            status.setAttribute('data-error', 'true');
          }
        })
        .catch(function () {
          if (status) {
            status.textContent = 'No pudimos enviar tus datos. Revisa tu conexión e intenta de nuevo.';
            status.setAttribute('data-error', 'true');
          }
        })
        .then(function () {
          form.dataset.ltSubmitting = 'false';
          if (submit) { submit.disabled = false; submit.textContent = original; }
        });
    });
  });

  if (cfg.funnelId && cfg.stepId) {
    fetch(apiBase + '/api/public/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ funnelId: cfg.funnelId, stepId: cfg.stepId, type: 'view' }),
      keepalive: true
    }).catch(function () {});
  }
})();
`;

export function metaPixelSnippet(pixelId: string | null | undefined) {
  if (!pixelId || !/^[0-9]{5,30}$/.test(pixelId)) return "";
  return `<script>
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${pixelId}');
fbq('track','PageView');
</script>
<noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1"/></noscript>`;
}

export function renderBlockPage(input: {
  title: string;
  description?: string;
  funnelId: string;
  stepId: string;
  blocks: unknown[];
  canonicalUrl: string;
  apiBaseUrl: string;
  cssPath: string;
  jsPath: string;
  pixelSnippet?: string;
}) {
  const title = escapeHtml(input.title);
  const description = escapeHtml(input.description ?? "");
  const config = JSON.stringify({
    apiBase: input.apiBaseUrl,
    funnelId: input.funnelId,
    stepId: input.stepId,
  }).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${title}</title>
<meta name="description" content="${description}" />
<link rel="canonical" href="${escapeHtml(input.canonicalUrl)}" />
<link rel="stylesheet" href="${escapeHtml(input.cssPath)}" />
</head>
<body>
<main>${renderBlocks(input.blocks, {
    funnelId: input.funnelId,
    stepId: input.stepId,
    apiBaseUrl: input.apiBaseUrl,
  })}</main>
${input.pixelSnippet ?? ""}
<script>window.__LT_PAGE__=${config};</script>
<script defer src="${escapeHtml(input.jsPath)}"></script>
</body>
</html>`;
}

export function renderNotFoundPage() {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>Página no encontrada</title>
<style>
:root{color-scheme:dark}
*{box-sizing:border-box}
html,body{min-height:100%}
body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:32px 20px;background:#080908;color:#f4f6ee;font-family:Manrope,system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.55}
.shell{width:min(100%,520px)}
.panel{border:1px solid #30352e;border-radius:12px;background:#121512;padding:clamp(28px,6vw,44px)}
.code{margin:0;font-family:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;font-weight:600;letter-spacing:.12em;color:#f6d662}
h1{margin:12px 0 0;font-size:clamp(2rem,7vw,3rem);line-height:1.03;letter-spacing:-.03em;font-weight:800;text-wrap:balance}
p.message{margin:16px 0 0;max-width:46ch;color:#a8ada0;font-size:15px}
.divider{margin:26px 0 16px;border-top:1px solid #30352e}
p.hint{margin:0;color:#84897c;font-size:12px}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>
</head>
<body>
<main class="shell">
  <section class="panel" aria-labelledby="not-found-title">
    <p class="code">ERROR 404</p>
    <h1 id="not-found-title">Esta página no existe</h1>
    <p class="message">La dirección que intentas abrir no está disponible o cambió de ubicación. Revisa la URL o vuelve al enlace original.</p>
    <div class="divider" aria-hidden="true"></div>
    <p class="hint">También puedes volver a la página anterior desde tu navegador.</p>
  </section>
</main>
</body>
</html>`;
}

export function injectDocumentMeta(html: string, input: { canonicalUrl?: string; pixelSnippet?: string }) {
  let output = html;
  if (input.canonicalUrl) {
    const link = `<link rel="canonical" href="${escapeHtml(input.canonicalUrl)}" />\n`;
    output = output.includes("</head>")
      ? output.replace("</head>", `${link}</head>`)
      : `${link}${output}`;
  }
  if (input.pixelSnippet) {
    output = output.includes("</body>")
      ? output.replace("</body>", `${input.pixelSnippet}\n</body>`)
      : `${output}\n${input.pixelSnippet}`;
  }
  return output;
}
