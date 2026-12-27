# Levertools Landing Composition

## Purpose

Translate the chosen direction, copy and funnel structure into a **valid Levertools PageSchema**. This skill is mandatory and always applied by the backend.

## Allowed blocks

`hero`, `section`, `columns`, `feature-grid`, `headline`, `text`, `link`, `image`, `video`, `button`, `modal`, `card`, `form`, `testimonial`, `logo-cloud`, `pricing`, `faq`, `countdown`, `cta`, `footer`.

- Containers: `section`, `columns`, `feature-grid` accept `children`.
- Leaf blocks must not have `children`.
- Maximum 20 top-level blocks per landing; maximum depth 5.
- Maximum 2,000 characters per text field.
- URLs must be `https://...`, relative `/...`, or anchors `#...`.
- Never output raw HTML, CSS, JavaScript, `<script>`, `<iframe>`, or arbitrary style strings.
- Use only supported `Block.style` groups: background, border, effects, layout, typography, media, button, form, responsive, advanced. Do not invent unsupported keys.

## Variants

Use variants deliberately:
- `hero`: `split`, `centered`, `minimal` (prefer `split` or product-led over default centered).
- `feature-grid`: `cards`, `list`, `bento`.
- `pricing`: `single`, `cards`, `comparison`.
- `cta`: `banner`, `card`.
- `testimonial`: `quote`, `avatar`.

## Composition rules for an impactful page

- Pick one `themeId`: `aurora` (dark gradient tech), `minimal` (light airy), `neon` (dark bold launch), `editorial` (serif magazine), `product` (clean ecommerce/SaaS).
- Create rhythm: alternate dense proof/content sections with quiet text or CTA sections. Do not stack five identical card grids.
- Hero should contain a strong `headline`, `subheadline` and one primary `button`/CTA; use `image` only for real product proof or a meaningful visual placeholder.
- Use `columns`/`feature-grid` with 2–3 children for benefits; use `section` for editorial stacks; use `pricing` only when price/plans are real or clearly framed.
- Use `form` on opt-in/lead pages; use `faq` for objections; use `testimonial`/`logo-cloud` only with real or clearly editable proof.
- Use `countdown` only for true urgency; never fake scarcity.
- Use `footer` at the end with legal links.
- Keep copy and shapes accessible: readable contrast, descriptive alt text, no text embedded in images, no blinking, no autoplaying audio.

## Response shape

Return a JSON object: `{ name, themeId, blocks }`. Each block: `{ type, variant?, props, style?, children? }`. No extra top-level keys. Prefer 8–14 well-chosen blocks from `hero` through `footer`.
