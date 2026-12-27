# Freeform Landing Contract

## Purpose

Generate a complete, visually distinctive landing as freeform **HTML + CSS + JS**, but make it analyzable and editable by the Levertools builder. This skill is mandatory for freeform generation.

## Output JSON

Return only valid JSON:

```json
{
  "name": "Landing name",
  "meta": { "title": "SEO title", "description": "SEO description" },
  "html": "<section data-lt-block ...>...</section>",
  "css": "...",
  "js": "..."
}
```

- `html` is a body fragment, not a full document. Do not include `<html>`, `<head>`, `<body>`, `<style>` or `<script>` tags in `html`.
- `css` contains all page CSS. Use custom properties `--lt-primary`, `--lt-bg`, `--lt-surface`, `--lt-text`, `--lt-radius` for the main palette and geometry, but you are free to combine any other colors, gradients and styles. The backend also detects every literal color used so the builder can recolor the whole landing globally without limiting the design.
- `js` contains only small progressive interactions. It never receives secrets and must not rely on cookies or same-origin storage.
- Avoid external JavaScript dependencies; external fonts/images are allowed via HTTPS.
- Keep the output within 500 KB for HTML, 250 KB CSS and 250 KB JS.

## Editable annotations (required)

Every major section must be a top-level annotated block. Keep total design freedom over layout, CSS and JS, but annotate the elements the user must be able to edit:

```html
<section data-lt-block data-lt-id="hero-1" data-lt-type="hero" id="hero">
  <h1 data-lt-id="hero-1-headline" data-lt-field="headline" data-lt-editable="text">...</h1>
  <p data-lt-id="hero-1-sub" data-lt-field="subheadline" data-lt-editable="text">...</p>
  <a data-lt-id="hero-1-cta" data-lt-field="cta" data-lt-editable="link" href="#oferta">Reservar mi plaza</a>
  <img data-lt-id="hero-1-img" data-lt-field="image" data-lt-editable="image" src="https://..." alt="..." />
</section>
<section data-lt-block data-lt-id="offer-1" data-lt-type="offer" id="oferta">
  <h2 data-lt-id="offer-1-title" data-lt-field="title" data-lt-editable="text">...</h2>
  <video data-lt-id="offer-1-video" data-lt-field="video" data-lt-editable="video" src="https://.../video.mp4" controls playsinline></video>
  <iframe data-lt-id="offer-1-embed" data-lt-field="video" data-lt-editable="video" src="https://www.youtube.com/embed/..." title="..." loading="lazy" allowfullscreen></iframe>
  <form data-lt-id="offer-1-form" data-lt-field="action" data-lt-editable="form" action="#contacto" method="get">
    <label>Tu email <input type="email" name="email" required /></label>
    <button type="submit">Quiero mi plaza</button>
  </form>
</section>
```

- `data-lt-block` marks a detected block/section; add a stable `id` anchor to every section so links and forms can scroll to it.
- `data-lt-id` must be unique in the document.
- `data-lt-type` should be one of: `hero`, `navbar`, `features`, `benefits`, `problem`, `solution`, `offer`, `pricing`, `testimonial`, `proof`, `faq`, `cta`, `footer`, `custom`.
- `data-lt-field` marks an editable field; `data-lt-editable` is `text`, `image`, `link`, `video` or `form`.
- **Images**: every meaningful image must be `<img data-lt-id data-lt-field="image" data-lt-editable="image" src="https://..." alt="...">` so it can be replaced by URL or upload.
- **Videos**: every video must be `<video>` with `src` or `<iframe>` (YouTube/Vimeo embed) annotated with `data-lt-id`, `data-lt-field="video"`, `data-lt-editable="video"`, so it can be replaced by a new URL.
- **Links and CTA buttons**: use real `<a href="https://...">` or `<a href="#anchor">` styled as buttons, annotated with `data-lt-id`, `data-lt-field="cta"`, `data-lt-editable="link"`. Never use clickable `<div>` or `<span>` for navigation.
- **Forms**: annotate the `<form>` with `data-lt-id`, `data-lt-field="action"`, `data-lt-editable="form"` and an `action` that is either an `https://` redirect URL or a `#anchor` section. If `action` starts with `#`, the trusted runtime scrolls to that section on submit; external `https://` actions redirect/submit normally. Use real inputs with standard `name` attributes (`name`, `phone`, `email`, `address`, `comment`, etc.); for order/COD offers include at least `phone` and `name`. The builder can switch a form to the Adcombo integration (server-side order creation using `phone`, `name`, `email`, `address` and tracking fields).
- **Icons (required)**: include a coherent set of original inline SVG icons created for this landing. Draw them directly in `html` with a consistent `viewBox="0 0 24 24"`, consistent stroke/fill logic, `currentColor` or `--lt-*` variables and `aria-hidden="true" focusable="false"` for decorative icons. Do not use emojis, Unicode symbols, icon fonts, Google Material Symbols, CDN scripts, external icon libraries or copied brand logos. Use icons in meaningful places (benefits, steps, proof, contact, CTA arrows) without saturating the page; never add `data-lt-field`/`data-lt-editable` to decorative SVG icons.
- Every editable element should also have a unique `data-lt-id`.
- The backend will also auto-detect missing blocks/fields, but explicit annotations produce the best editing experience.

## Design and conversion rules

- Follow the selected art-direction, copywriting, structure and audit skills.
- Create a complete landing argument from hero to footer; no filler sections.
- Use real semantic HTML, accessible labels/alt text, keyboard-usable links and forms.
- Mobile-first responsive CSS at 390px; no horizontal overflow.
- Provide focus styles, `prefers-reduced-motion` support and readable contrast.
- Use real or clearly labeled editable proof; never fake testimonials, numbers or logos.
- No placeholders like `Lorem ipsum`, `Section 1` or `Your headline here`.

## Security

- Never include secrets, API keys, tokens, cookies or credentials.
- Never include `<script>` inside `html`; inline SVG must not contain `<script>`, event attributes (`on*`) or `<foreignObject>`.
- Do not use `javascript:` URLs or `eval`/`new Function` in `js`.
- Do not try to access parent frames, cookies, localStorage of the builder or the Levertools API with credentials.
- Forms should use `#anchor` for in-page scroll or an `https://` action for redirection; never `javascript:` or `data:` actions.
