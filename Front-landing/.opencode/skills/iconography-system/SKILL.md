# Iconography System

## Purpose

Give every landing a **custom, original inline SVG icon set** designed for that specific brand and visual direction. The goal is differentiation: icons should feel authored for this offer, not copied from the same generic icon pack used by every AI landing.

This skill is optional and reinforces the icon rules in `freeform-landing-contract`. The AI authors the SVG markup inside the HTML; the backend only sanitizes unsafe markup and never replaces icons with a fixed catalog.

## Core principle

Design the icon family from the landing's art direction and subject matter.

- **Match the world**: editorial/quiet → thin refined line icons or typographic marks; bold/poster → chunky geometric or solid shapes; organic/wellness/food → curved, hand-drawn-feeling geometric paths; technical/SaaS → precise grids, nodes, brackets and measured geometry.
- **Derive symbols from the offer**: use concepts from the product, audience, ritual, materials or transformation. For a matcha ritual, think leaf, bowl, whisk, steam, calm, energy, daily habit — not generic rocket/shield icons.
- **One family**: all icons on the page must share stroke or fill logic, corner language, level of detail, scale and optical weight.
- **Simple enough to read at 18–24px**: prefer 2–8 primitives (paths, circles, lines, rects) per icon. Avoid photorealism, tiny details and complex tracing.
- **No fixed library**: invent the shapes. Do not copy brand logos, trademarked symbols, emoji or an existing icon set verbatim.

## Inline SVG rules

Write each icon directly in the `html` field. Example structure (replace the paths with your own shapes):

```html
<svg class="lt-icon" viewBox="0 0 24 24" width="24" height="24"
     fill="none" stroke="currentColor" stroke-width="1.8"
     stroke-linecap="round" stroke-linejoin="round"
     aria-hidden="true" focusable="false">
  <path d="M12 3c3.5 2.2 5.5 5.2 5.5 8.6A5.5 5.5 0 0 1 12 17a5.5 5.5 0 0 1-5.5-5.4C6.5 8.2 8.5 5.2 12 3Z" />
  <path d="M12 21V9" />
</svg>
```

Required/strongly recommended attributes:

- `viewBox="0 0 24 24"` (or another consistent grid if the art direction needs it, but keep one grid for the whole page).
- `fill="none"` + `stroke="currentColor"` for a line family, or `fill="currentColor"` for a solid family. You may use a controlled mix (for example filled accent details) if the style stays consistent.
- `stroke-width` consistent across the family (typical: `1.6`, `1.75`, `1.8` or `2`).
- `stroke-linecap="round"` and `stroke-linejoin="round"` for friendly/refined line icons; sharp caps/joins only if the direction calls for it.
- `width="24" height="24"` or CSS sizing; size icons optically with CSS classes.
- `aria-hidden="true" focusable="false"` for decorative icons.
- Colors via `currentColor`, `var(--lt-primary)`, `var(--lt-bg)`, `var(--lt-surface)` or `var(--lt-text)` so the global palette recolors icons automatically. Avoid hardcoded colors unless intentionally part of an illustration.
- Do not include `<script>`, event attributes (`onclick`, `onload`, etc.), `<foreignObject>`, external `<use href="...">` or remote assets inside SVG.

Optional sizing CSS:

```css
.lt-icon { width: 22px; height: 22px; flex: none; display: inline-block; vertical-align: middle; }
.lt-icon-wrap { display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; border-radius: 12px; }
```

## Where to use icons

Use icons with intent, not as confetti. Aim for a coherent set across the page, typically 4–8 icon moments:

- **Hero**: one small emblem, cue or CTA arrow if it supports the composition; do not crowd the headline.
- **Benefits / features**: each key benefit or feature card gets one icon drawn from its concept; use the same container/alignment system.
- **Method / steps**: step markers or small custom symbols that explain the sequence.
- **Proof / guarantees**: trust symbols (check, seal, lock, clock, card, return) drawn in the same family.
- **Contact / logistics**: location, mail, phone, hours, delivery or calendar icons where relevant.
- **CTA buttons**: a small arrow or action symbol can improve affordance; keep it consistent across CTAs.
- **Footer / navigation**: use sparingly; avoid decorative icon rows with no meaning.

Do not put an icon next to every heading automatically. Do not mix emoji, Unicode arrows, icon fonts and SVG in the same page. Do not draw fake certification seals or imply endorsements.

## Accessibility

- Decorative icons: `aria-hidden="true" focusable="false"`.
- Icon-only button or link: add an accessible `aria-label` and visible hover/focus feedback.
- Meaningful icon with text: usually decorative because the text carries the meaning.
- Maintain contrast: icon contrast should meet the same readable standard as text against its surface.
- Do not encode essential information only in an icon without text.

## Motion (optional)

- Use CSS transitions/animations on `currentColor`, `transform` or `stroke-dashoffset`; keep them subtle and respect `prefers-reduced-motion`.
- A small hover lift, icon draw-in on the hero or a single authored reveal is enough. Never animate every icon identically if it distracts from the offer.
- No external icon animation libraries.

## Anti-patterns

- Generic repeated pack of shields/rockets/zaps that has nothing to do with the offer.
- Emojis (`✨`, `🚀`, `✅`) or Unicode symbols standing in for icons.
- Google Material Symbols, Font Awesome, Lucide CDN, Iconify scripts or any external icon dependency as the main source.
- Mismatched stroke weights, mixed line + filled + emoji styles, inconsistent icon sizes.
- Overly detailed or tiny paths that become illegible at 20px.
- Icons with hardcoded colors that clash with the landing palette.
- Duplicating the same icon for unrelated concepts.
- Using icons to fake proof, awards or certifications.

## Integration with Levertools freeform

- Put icons inline in the `html` field inside the annotated blocks and CTA links/buttons; do not add `data-lt-field` or `data-lt-editable` to decorative SVG icons.
- Keep icons inside annotated blocks/links so the user can move, duplicate or delete sections with the builder toolbar.
- The backend strips unsafe SVG content (`<script>`, event attributes, `<foreignObject>` and unsafe references) while preserving your custom shapes and attributes.
- Use the landing variables `--lt-primary`, `--lt-bg`, `--lt-surface`, `--lt-text` so icons respond to the global palette.
- `freeform-landing-contract` is still mandatory: output only JSON `{ name, meta, html, css, js }`, annotate blocks/fields and keep the page editable.

## Final icon check

- Does the page have several original inline SVG icons in meaningful places?
- Do the shapes feel specific to this brand/offer and coherent with the visual direction?
- Do all icons share grid, stroke/fill logic, size and optical weight?
- Do they inherit color from the palette and work on mobile at 390px?
- Are emojis/external icon libraries absent and accessibility attributes present?
