# Landing Art Direction

## Purpose

Commit the landing to one distinctive visual direction before generating copy or blocks. The page must look designed for this specific offer, not like a generic AI SaaS template.

## Mandatory direction brief

Before generating the page, decide and state:

1. **Subject and job**: product, audience, and the one action the page must produce.
2. **Macrostructure**: product-led split, editorial story, stat-led, bento, dark-luxury, or bold poster. Choose one.
3. **Type personality**: editorial serif, geometric grotesk, technical mono-accent, expressive display, or quiet bookish. Only use built-in theme fonts unless the project explicitly provides a safe font id.
4. **Palette family**: one base temperature, two neutrals, one accent. Use `aurora`, `minimal`, `neon`, `editorial`, or `product` as the starting theme.
5. **Motion character**: restrained, expressive, or none. Prefer one orchestrated moment over fade-up on every section.

## Anti-generic rules

- Never default to: centered hero + Inter-like type + purple gradient + three identical cards + glowing orbs.
- Pick one **signature element** (e.g. oversized editorial headline, product-led hero composition, asymmetric bento, proof stat band, dramatic color block) and keep everything else disciplined.
- Vary the rhythm: do not repeat the same card grid for every section. Mix editorial text, image, feature grid, pricing, testimonial and CTA.
- Use whitespace, contrast, scale and alignment as the main design tools; effects are secondary.
- Avoid decorating everything. One bold moment per page.
- Make the hero answer in five seconds: what is it, who is it for, what changes, and what to do next.
- Use real copy and concrete proof. Never invent customer logos, metrics or testimonials.

## Mapping to Levertools

- Choose one `themeId` from `aurora`, `minimal`, `neon`, `editorial`, `product` that fits the offer and traffic temperature.
- Use block variants and styles to express the direction: hero `split` for product-led, `centered` only when the message is exceptionally strong, `minimal` for high-intent offers.
- Use `section`, `columns`, `feature-grid` intentionally: asymmetric content, alternating media/text, comparison panels, not repetitive equal cards.
- Use `image`/`video` only when it carries real product proof; otherwise prefer typography and layout.
- If the brand is missing, infer a tasteful direction from the niche and state it in the plan; do not ask the user mid-generation.

## Output guidance

Return a concise plan before blocks: direction name, rejected default, themeId, signature element, tone, and layout rhythm. Then generate the landing with consistent choices.
