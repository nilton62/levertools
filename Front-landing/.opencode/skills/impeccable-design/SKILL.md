# Impeccable Design

> Adapted and condensed for Levertools freeform landings from **Impeccable** (`pbakaus/impeccable`, Apache License 2.0, Copyright 2025 Paul Bakaus). This file is a modified, condensed derivative; external browser/script commands were removed and mapped to static self-review rules for annotated HTML/CSS/JS.

## Purpose

Deliver out-of-distribution craft for a **Persuade** surface (landing page): production-grade visual quality, clear visual hierarchy, strong typography, intentional color, accessible interactions and a complete point of view. The brief wins: honor the offer, audience, language and any pinned aesthetic instead of redirecting it toward a house style.

## Craft floor

Before returning, verify these principles in the generated page:

- **Contrast**: body/placeholder text ≥ 4.5:1; large text and UI graphics ≥ 3:1. On colored surfaces, tint secondary text from the surface hue or foreground; never use flat generic gray.
- **Depth**: shadows need an offset and soft blur. Zero-offset colored halos are decoration, not depth. Pick one elevation system: border or soft shadow, not both competing.
- **Spacing**: tight groups, generous separation between sections. Put more space above a heading than below it. Keep consistent rhythm and alignment.
- **Typography**: body measure around 65–75ch; display max around 6rem; tracking floor around `-0.04em`; balanced headings; clear scale and weight steps. Test real copy mentally at 390px and desktop; fix overflow and awkward line breaks.
- **Color**: commit to a palette derived from the offer/material. Use `--lt-primary`, `--lt-bg`, `--lt-surface`, `--lt-text` and supporting variables; keep contrast strong. Avoid default purple/neon gradients unless the brief asks for them.
- **Motion**: one authored moment, not scattered effects or identical fade-ups on every section. Use strong ease-out curves from a visible default. Use blur, clip-path, mask or shadow only when they improve smoothness; respect `prefers-reduced-motion`.
- **States**: define hover, focus-visible, active/pressed, disabled and validation/error states where relevant. Forms need labels, focus rings, clear errors and accessible controls.
- **Browser surfaces**: style selection, focus rings, underline offsets and controls from the palette instead of leaving mismatched browser defaults.
- **Copy**: use the product's own language; controls name their action; errors name the problem and recovery. Keep copy plain and concrete.

## Refuse category defaults

Do not ship these unless the brief genuinely earns them:

- Same-size icon + heading + text card grids as the page structure; nested cards are always wrong.
- Hero-metric template: big number + small label + supporting stats + accent.
- Kicker or eyebrow above headings (delete the label).
- Section numbers `01 / 02 / 03` unless sequence carries real information.
- Gradient text instead of weight or size.
- Glass/blur as decoration instead of a specific effect.
- A colored bar on one side of a rounded box (one-sided border, inset shadow or pseudo-element). Use a full border, tint or leading icon/label.
- Hard offset shadows outside a genuinely neo-brutalist world.
- Sparklines, progress rings and soft-shadowed rounded rectangles substituting for real content.
- Monospace used as a "technical" costume rather than for code, data or measurement.
- System display faces (Impact, Arial Black, platform sans) as the brand's display voice without a deliberate reason.
- Unicode glyphs or emoji standing in for icons. Use a consistent set of original inline SVG icons drawn for the subject, or text.
- Geometric masks approximating organic photographic contours; choose images that fit the composition instead.

## Landing structure and craft

- Make the offer and next step clear in the first viewport. Show one outcome; explain it on first scroll.
- Use varied section structures: editorial split, full-bleed image, bento/asymmetric grid, comparison, proof band, FAQ and closing CTA. Do not repeat one card grid everywhere.
- Keep one strong focal point per section. Let typography, spacing and imagery carry the page; reserve effects for one or two moments.
- Cards: radii around 12–16px; pills for small controls; consistent padding and border/elevation logic.
- Images need honest subject matter, alt text and intentional crop. Never use mismatched or invented proof.
- Forms: simple labels, visible inputs, clear submit CTA, privacy/consent text when needed.

## Accessibility and responsive behavior

- Semantic landmarks (`header`, `main`, `section`, `footer`), heading order and accessible labels.
- Keyboard usable links, buttons and forms with visible `:focus-visible` styles.
- Touch targets comfortable; hover-only effects gated with `@media (hover: hover) and (pointer: fine)`.
- Mobile-first layout at 390px; check tablet and wide desktop; no horizontal overflow; fluid type with `clamp()`.
- Text alternatives for media; decorative elements hidden from assistive tech.

## Levertools freeform output rules

- Return only JSON `{ name, meta, html, css, js }`.
- Annotate major sections with `data-lt-block`, unique `data-lt-id`, `data-lt-type` and a stable `id`. Annotate editable fields with `data-lt-id`, `data-lt-field` and `data-lt-editable` (`text|image|link|video|form`).
- CSS is all page CSS. No `<style>` or `<script>` inside HTML; JS is small progressive vanilla code with no external libraries.
- Do not require unavailable tools: no MCP browser calls, screenshots, `DESIGN.md` files, fonts download scripts or terminal commands. Perform the craft-floor audit by inspecting your own HTML/CSS/JS before returning.
- Keep `--lt-primary`, `--lt-bg`, `--lt-surface`, `--lt-text` variables for global palette editing without limiting additional colors.

## Final self-review

- Contrast, spacing, type scale and color hierarchy pass the craft floor.
- No banned/default patterns appear without a deliberate reason.
- Every section is complete, responsive and editable; controls and CTAs have clear actions.
- Motion is minimal, purposeful and respects reduced motion.
- The page is production-grade, not a wireframe or placeholder.
