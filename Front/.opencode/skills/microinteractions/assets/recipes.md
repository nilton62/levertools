# Recetas de microinteracciones

Usa los tokens de `motion-tokens.css`. Ajusta clases a tu sistema.

## Botón con press

```css
.btn {
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    transform var(--motion-instant) var(--ease-standard);
}

.btn:active:not(:disabled) {
  transform: scale(0.98);
}
```

## Toggle / switch

```css
.switch-thumb {
  transition: transform var(--motion-fast) var(--ease-standard);
}

.switch[aria-checked="true"] .switch-thumb {
  transform: translateX(20px);
}
```

## Input focus

```css
.input {
  transition:
    border-color var(--motion-fast) var(--ease-standard),
    box-shadow var(--motion-fast) var(--ease-standard);
}

.input:focus-visible {
  border-color: var(--cyan);
  box-shadow: 0 0 0 3px var(--ring);
}
```

## Modal

```css
@keyframes modal-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.modal {
  animation: modal-in var(--motion-slow) var(--ease-enter);
}

.modal-backdrop {
  animation: fade-in var(--motion-base) var(--ease-standard);
}
```

## Toast

```css
@keyframes toast-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.toast {
  animation: toast-in var(--motion-fast) var(--ease-enter);
}
```

## Skeleton

```css
@keyframes shimmer {
  from { background-position: 200% 0; }
  to { background-position: -200% 0; }
}

.skeleton {
  background: linear-gradient(
    90deg,
    rgb(255 255 255 / 0.04),
    rgb(255 255 255 / 0.10),
    rgb(255 255 255 / 0.04)
  );
  background-size: 200% 100%;
  animation: shimmer 1.4s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
  .skeleton { animation: none; }
}
```

## Success check

```css
@keyframes check-in {
  from { transform: scale(0.8); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}

.check {
  animation: check-in var(--motion-base) var(--ease-emphasized);
}
```

## Acordeón con grid

```css
.accordion-panel {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows var(--motion-base) var(--ease-standard);
}

.accordion[data-open="true"] .accordion-panel {
  grid-template-rows: 1fr;
}

.accordion-panel > div {
  overflow: hidden;
}
```

## Tabs

```css
.tab-indicator {
  transition: transform var(--motion-base) var(--ease-standard);
}
```

## Lista con stagger

```css
.list > * {
  animation: motion-fade-up var(--motion-base) var(--ease-enter) both;
}

.list > *:nth-child(1) { animation-delay: 0ms; }
.list > *:nth-child(2) { animation-delay: 40ms; }
.list > *:nth-child(3) { animation-delay: 80ms; }
.list > *:nth-child(4) { animation-delay: 120ms; }
.list > *:nth-child(5) { animation-delay: 160ms; }
```

## Nota

Toda receta debe respetar `prefers-reduced-motion`. Si el proyecto usa otra librería, traduce los tokens, no las duraciones.
