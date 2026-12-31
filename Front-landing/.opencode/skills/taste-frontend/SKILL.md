# Taste Frontend

> Adapted and condensed for Levertools freeform landings from **Taste Skill** (`Leonxlnx/taste-skill`, MIT License, Copyright (c) 2026 Leonxlnx). This version removes external tool/script requirements and maps the design direction to annotated freeform HTML/CSS/JS.

## Purpose

Give the landing a specific, designed art direction instead of a generic AI template. The page must look made for this offer, with a clear point of view, confident composition and real content.

## Direction before code

1. **Public opening**: in three seconds the visitor must understand what the offer is, who it is for, what changes and what to do next.
2. **One dominant idea**: let one subject, image, phrase or typographic gesture lead the hero. Do not spread equal emphasis across everything.
3. **Infer the world**: from the offer, audience and tone decide a specific visual world (editorial, product-led, place/physical, software/technical, luxury/quiet, bold poster, etc.). Avoid defaulting to a generic dark SaaS hero.
4. **Change rhythm**: alternate sections with different density and scale. Use at least 6–8 meaningful sections when the brief supports it: opening, tension/problem, evidence, product/offer explanation, benefits or method, proof, offer/CTA, FAQ, closing CTA and footer. Do not add filler sections just to hit a count.
5. **Signature move**: include one memorable design moment (oversized headline, asymmetric composition, dramatic color block, image treatment, typographic contrast, editorial grid) and keep the rest disciplined.

## Anti-slop rules

Avoid unless the brief explicitly demands them:

- Centered hero + Inter-like font + purple/neon gradient + three identical icon cards.
- Kicker/eyebrow labels above headlines; `01 / 02 / 03` section numbers without real sequence.
- Same-size icon+heading+text card grids repeated section after section.
- Glass/blur decoration, glowing orbs, gradient text, decorative status badges and generic "Powered by AI" marks.
- Rounded boxes with a colored bar on one side, hard offset shadows outside an intentional neo-brutalist world.
- Emoji or Unicode glyphs standing in for icons.
- Invented testimonials, logos, metrics, awards, guarantees or features.
- Generic stock-photo collages with mismatched lighting; use one coherent image direction and real or clearly labeled illustrative assets.

## Composition and type

- Lead with hierarchy: one H1 idea, grouped supporting copy, clear CTA. Keep hero copy short; avoid walls of text.
- Change scale midway through the page. Pair large statements with compact proof or detail.
- Use whitespace, alignment, contrast and cropping as primary tools; effects are secondary.
- Build a clear type scale with deliberate weights and tracking. Body measure around 65–75ch; display headings must fit mobile without clipping.
- Use at most one accent family plus neutrals; derive color from the subject/brand. Declare elevation once (border or shadow, not both heavily).
- Icons must be original inline SVG drawn for this brand in one consistent style (or a clean text label). Prefer a few strong icons over many weak ones; never use emoji, icon fonts or generic repeated packs as the main iconography.
- Keep motion purposeful and minimal; see the Emil design-engineering skill when selected.

## Copy and conversion

- Write in Spanish unless the prompt asks otherwise. Use plain, specific language in the product's voice.
- Name the offer, audience and outcome concretely. Controls name their action ("Quiero mi plaza", "Descargar guía").
- Keep factual claims from the prompt. If proof is missing, use honest framing or clearly labeled illustrative examples; never fake it.
- Primary CTA must be obvious in the opening and repeated at decision points with a clear destination (`#ancla` or `https://...`).

## Levertools freeform output rules

- Return the required JSON `{ name, meta, html, css, js }`; do not include markdown or commentary.
- HTML is one body fragment. Annotate every major section with `data-lt-block`, unique `data-lt-id`, `data-lt-type` and a stable `id` anchor.
- Annotate editable text, images, videos, links/CTA buttons and forms with `data-lt-id`, `data-lt-field` and `data-lt-editable` (`text|image|link|video|form`). CTA buttons are `<a>` links styled as buttons.
- Define and use `--lt-primary`, `--lt-bg`, `--lt-surface`, `--lt-text` for the main palette; additional colors are welcome. The builder detects all colors for global palette editing.
- Use responsive mobile-first CSS tested mentally at 390px, 768px and desktop. No horizontal overflow.
- No React, Tailwind, build tools, external JS libraries, `<script>` inside HTML, file-system commands or browser scripts. `js` is small vanilla JS only.
- Respect real content and accessibility: semantic landmarks, alt text, labels, visible focus, contrast, `prefers-reduced-motion`.

## Final self-review

Before returning, check:

- Can a first-time visitor explain the offer and next step after three seconds?
- Is there one distinctive visual idea and varied section rhythm, not a template?
- Are all sections annotated and editable, with unique IDs and anchors?
- Is the mobile hierarchy clear with no clipped text or overflow?
- Are claims honest, copy specific and CTAs functional?
- Does the page avoid the anti-slop list above unless the brief earns it?
