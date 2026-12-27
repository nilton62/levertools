# Emil Design Engineering

> Adapted and condensed for Levertools freeform landings from **Emil Kowalski's Design Engineering skill** (`emilkowalski/skills`, MIT License, Copyright (c) 2026 Emil Kowalski). This version removes React/Motion-specific APIs and maps the motion principles to static annotated HTML/CSS/JS.

## Purpose

Make the landing feel right through invisible craft: responsive press states, purposeful motion, strong easing, clean performance and cohesive detail. Taste is trained, not arbitrary — every interaction should feel like it was considered.

## Animation decision framework

Before adding an animation, answer in order:

1. **Should it animate?** Repeated/high-frequency actions should not animate or should be nearly instant. Landing pages are low-frequency surfaces, so motion can add identity when used with restraint.
2. **What is its purpose?** Valid reasons: spatial consistency, feedback, state indication, explaining a product, preventing jarring changes. "It looks cool" is not enough if it distracts from the offer.
3. **What easing?**
   - Entering/leaving or press feedback → strong ease-out.
   - Moving/morphing on screen → ease-in-out.
   - Hover/color change → ease.
   - Constant motion → linear.
   - Never use `ease-in` for UI elements; it feels sluggish and delayed.
4. **How fast?**
   - Button press feedback: 100–160ms.
   - Tooltips/small popovers: 125–200ms.
   - Dropdowns/selects: 150–250ms.
   - Modals/drawers/sheets: 200–500ms.
   - Most UI transitions stay under 300ms. Marketing/explanatory moments may be longer if they do not block reading or interaction.

Use stronger custom curves instead of weak defaults:

```css
:root {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
}
```

## Component and interaction principles

- **Buttons must feel responsive**: add a subtle `transform: scale(0.97)` on `:active` and transition `transform` with the strong ease-out curve (100–160ms).
- **Never animate from `scale(0)`**: start from `scale(0.95)` or `scale(0.9)` combined with opacity so elements appear from a visible shape.
- **Origin-aware popovers**: non-modal popovers/dropdowns scale from their trigger; modals stay centered.
- **Use transitions over keyframes for interruptible UI** (toggles, accordions, hover/press states). Keyframes are fine for one-time decorative reveals.
- **Asymmetric timing**: entering or deliberating can be slower; exiting or responding should be faster.
- **Stagger groups sparingly**: 30–80ms between items, never blocking interaction; one coordinated entrance per section is usually enough.
- **Useful CSS tools**:
  - `translateY(100%)` uses the element's own height.
  - `clip-path: inset(...)` can create clean reveals or overlays.
  - `transform-origin` should match the interaction source.
  - `@starting-style` is a progressive enhancement for entry transitions; ensure content is visible without it.
  - A subtle `filter: blur(2px)` can mask a crossfade between two states; keep blur small and smooth.
- **Hover only on real pointers**: wrap hover motion in `@media (hover: hover) and (pointer: fine)` so touch taps do not trigger false hover states.

## Performance rules

- Animate only `transform` and `opacity` where possible; avoid animating layout properties like `width`, `height`, `padding` or `margin` on the main path.
- Prefer CSS transitions/animations of `transform`/`opacity`; they run on the compositor and stay smooth while the page loads.
- For simple programmatic animation, the Web Animations API (`element.animate`) is lightweight and hardware-accelerated.
- Avoid updating a parent CSS variable every frame for drag/scroll effects; update `transform` directly on the affected element.
- Keep image/media dimensions stable (aspect-ratio / width / height) to avoid layout shift when assets load.

## Accessibility

- Respect `prefers-reduced-motion: reduce`: remove movement/position animations while keeping helpful opacity/color feedback and instant states.
- Do not hide essential content behind animations or require animation to reveal key information; content must remain readable if JS fails.
- Maintain visible focus styles and generous touch targets on links/buttons/forms.
- Use semantic controls (`<a>`, `<button>`, `<details>`, real inputs) instead of non-interactive elements with click handlers.

## Applying this to Levertools landings

- Use one or two authored motion moments total (for example: hero entrance, reveal of key proof images on scroll, a refined hover/press on the primary CTA, subtle accordion FAQ). Do not animate every section identically.
- Scroll reveals: keep content visible by default in HTML/CSS; progressively enhance with vanilla `IntersectionObserver` if used, and respect reduced motion. Never block copy/CTA visibility on JS.
- FAQ/details, nav menu, sticky header and CTA hover/press are ideal candidates for purposeful transitions.
- No external animation libraries, no React hooks or Framer Motion/WAAPI dependencies beyond vanilla browser APIs.
- Keep the primary CTA readable and clickable at every moment; decorative motion must never delay it.
- CSS includes `--ease-out`, `--ease-in-out` variables and reduced-motion media query when motion is present.

## Levertools freeform output rules

- Return only JSON `{ name, meta, html, css, js }`.
- Annotate sections with `data-lt-block`, unique `data-lt-id`, `data-lt-type` and stable `id` anchors. Annotate editable text, images, videos, links/buttons and forms with `data-lt-id`, `data-lt-field` and `data-lt-editable`.
- HTML has no `<script>` tags. JS is small, dependency-free vanilla code placed in the `js` field only.
- Use and preserve `--lt-primary`, `--lt-bg`, `--lt-surface`, `--lt-text` variables so the palette remains globally editable.

## Final motion review

- Every animation has a clear purpose and frequency justification.
- Easing is intentional (strong ease-out for entry/feedback, never `ease-in` for UI).
- Durations are snappy (press 100–160ms, UI under ~300ms) with asymmetric exit timing.
- Buttons have a subtle active press state; entries do not start from `scale(0)`.
- Hover motion is gated to fine pointers; reduced motion and keyboard focus are supported.
- Nothing blocks content, causes layout shift or depends on an external library.
