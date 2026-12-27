# Landing Conversion Audit

## Purpose

Act as the final quality gate for every generated landing. Audit the draft and fix it before returning. This skill is mandatory and is applied after the composition skill.

## Audit checklist

### Message and offer

- [ ] A stranger can say what it is, who it is for and what to do next in five seconds.
- [ ] One offer, one audience, one primary CTA; the same CTA label repeats through the page.
- [ ] No competing equal CTA above the fold.
- [ ] Headline names an outcome; no vague `optimiza`, `potencia`, `transforma` without specifics.
- [ ] Copy is natural Spanish, short, scannable, without AI filler or exclamation spam.
- [ ] Proof is real or omitted; never invented logos, testimonials, ratings or numbers.
- [ ] Risk reversal is present for paid offers: guarantee, cancel anytime, trial, no card required.

### Structure and persuasion

- [ ] Hero contains headline, subheadline, CTA and one proof/visual cue.
- [ ] Problem → mechanism → benefits → proof → offer/pricing → FAQ → final CTA is present when relevant.
- [ ] Proof sits beside the claim it supports; objections are handled before the final CTA.
- [ ] FAQ answers real objections, not marketing filler.
- [ ] Opt-in has minimal fields; sales page has clear pricing/offer; thank-you has no competing offers.

### Visual quality (anti-template)

- [ ] Not every section is a centered heading with three equal cards.
- [ ] Hero variant is not centered by default; layout has hierarchy and a signature element.
- [ ] No stack of generic purple/blue gradient blobs, floating orbs or repeated glow cards.
- [ ] Typography, spacing, contrast and block variants create rhythm.
- [ ] No fake urgency, fake scarcity, fake discounts or unverifiable superlatives.
- [ ] Freeform uses valid annotated HTML/CSS/JS; block mode uses supported block props/styles.

### Iconography (freeform)

- [ ] The page includes a coherent set of original inline SVG icons in meaningful sections (benefits, steps, proof, contact or CTA arrows), not zero icons and not icon confetti.
- [ ] Icons feel drawn for this brand/offer and share one visual family (grid, stroke/fill logic, size and optical weight).
- [ ] Icons use `currentColor` or `--lt-*` variables so the global palette can recolor them; no hardcoded clashing colors.
- [ ] No emojis, Unicode substitutes, icon fonts, Google Material Symbols, CDN icon scripts or copied logos.
- [ ] Decorative SVGs include `aria-hidden="true" focusable="false"`; icon-only controls have `aria-label`.
- [ ] SVG markup contains no `<script>`, event attributes (`on*`) or `<foreignObject>`.

### Mobile, accessibility and performance

- [ ] Works at 390px: no horizontal overflow, CTA visible and readable, text not clipped.
- [ ] Contrast is readable; text is not only differentiated by color.
- [ ] Images have meaningful `alt`; decorative data is not encoded only in an image.
- [ ] Buttons/links have descriptive labels; no dead `#` links unless intentionally a placeholder.
- [ ] Forms have visible labels, correct input types, consent where needed and a clear success message.
- [ ] Avoid heavy assets/animations; use no more than necessary; no autoplaying media.

## Self-correction rules

If any critical check fails, rewrite the affected sections or copy before returning. Never return a page that invents proof; in block mode never exceed 20 blocks or use invalid BlockType; in freeform never return unannotated sections, unsafe SVG or HTML without the required editable annotations.

## Final output

Return the corrected landing plus a short internal plan (direction, audience, offer, CTA, skills applied). Do not expose this checklist to the end user.
