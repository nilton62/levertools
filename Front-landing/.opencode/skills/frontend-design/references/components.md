# Componentes — especificaciones visuales

La API sigue `react-best-practices`; la composición y el pulido, `spectacular-ui` + `impeccable`. Los primitives viven en `src/components/ui/`.

## Button

- Base: `inline-flex items-center justify-center gap-2 rounded-control text-[13px] font-semibold tracking-[0.01em] transition-[background-color,border-color,color,transform] duration-150 ease-out active:translate-y-px`.
- `primary`: `bg-primary text-on-primary hover:bg-text hover:text-bg` (oro → hueso).
- `secondary`: `border border-border bg-surface text-text hover:border-primary/60 hover:bg-surface-solid`.
- `ghost`: `border border-transparent text-muted hover:bg-text/[0.06] hover:text-text`.
- `danger`: `border border-danger/45 bg-danger/10 text-danger hover:bg-danger/15`.
- Tamaños: `sm` 36 px, `md` 40 px, `lg` 44 px. `isLoading` muestra spinner y bloquea clics.
- Foco: anillo `primary/60` + offset `bg`. Deshabilitado: opacidad 45 %, sin puntero.

## Input / Textarea / Select / Field

- Base: `rounded-control border border-border bg-elevated text-sm text-text placeholder:text-subtle`, hover `border-primary/40`, foco `border-primary ring-2 ring-primary/25`.
- Altura 40 px (`h-10`) en inputs y selects; textarea `min-h-24` con `leading-relaxed`.
- `Field`: label sans 13 px medium; ayuda muted 12 px; error `role="alert"` 12 px `text-danger`.

## Card

- `rounded-card border border-border bg-surface text-text`. Sin sombra.
- Padding habitual 20–32 px. Divide zonas con `divide-y divide-border` o filetes, nunca cards anidadas.

## Badge

- Rectángulo `rounded-[4px] border px-2 py-0.5 font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.06em]`.
- Tonos: neutral (`border-border bg-elevated text-muted`), success (menta), warning (ámbar), danger (coral), info (cobalto).

## Modal

- Overlay `bg-overlay`; panel `rounded-card border border-border bg-surface-solid shadow-[var(--shadow-overlay)]`; máx. 90dvh con scroll interno.
- Cabecera `font-display text-[28px] leading-[1.05]`; descripción sans 14 px muted; botón cerrar 36 px con icono `X` de lucide.
- Pie con filete superior y fondo `bg-elevated/60`.
- `theme="darkroom"` se mantiene para modales abiertos desde el builder (portal).

## EmptyState / Skeleton

- EmptyState: panel `border border-dashed border-border bg-surface/60`, icono lucide suelto en `text-primary`, título display 24 px, descripción sans 14 px, acción.
- Skeleton: `animate-pulse rounded-control bg-text/[0.07]`; `PageSkeleton` replica cabecera + tira de KPIs + dos paneles.

## Layout

- `Sidebar`: 248 px, borde derecho, marca oro + wordmark Bricolage; nav con icono lucide 16 px; activo en bloque `bg-primary text-on-primary`; usuario abajo con avatar cuadrado.
- `Topbar`: 56 px, borde inferior, breadcrumb mono + título sans 13 px; usuario y avatar a la derecha.
- `PageHeader`: título Bricolage 44–64 px + descripción muted + acciones; borde inferior.
- Tabs: botones `-mb-px border-b-2 pb-3 text-[13px]`; activo `border-primary text-primary`, inactivo `border-transparent text-muted hover:text-text`.

## Tablas ledger

- Contenedor `rounded-card border border-border bg-surface`; `thead` `bg-elevated/60 border-b border-border` con mono 11 px mayúsculas; filas `border-t border-border/70 hover:bg-text/[0.03]`.
- Nombre en `.font-display text-xl`; slug/meta en `font-mono text-xs text-subtle`; acciones fantasma a la derecha; eliminar con hover `bg-danger/10 text-danger`.

## CornerMarks

- `src/components/ui/corner-marks.tsx`: cuatro marcas en L de 10 px con `border-text/45` (o `tone="strong"`). Se usan alrededor del iframe del builder y de la vista previa, y en contenedores `relative`. No en cards normales.

## Builder (`.darkroom`)

- Contenedor raíz: `darkroom bg-bg text-text`; cabecera plana con filete; marca `L` oro; input de nombre 36 px; estado de guardado en tag mono.
- Pasos: tabs rectangulares con número mono; activo `border-primary bg-primary text-on-primary`.
- Toolbar del canvas: título display 24 px + contador mono; toggle de dispositivo segmentado con activo `bg-primary text-on-primary`.
- Canvas: cabecera mono (`Lienzo · Desktop · Vista en vivo`, `iframe aislado`), wrapper `relative` con `CornerMarks`, iframe `bg-white` (única superficie clara).
- Paneles laterales: `rounded-card border border-border bg-surface`; lista de bloques plana (activo `border-primary/60 bg-primary/10`, inactivo transparente con hover `bg-elevated`).
- Toolbar inyectada en el iframe (`EDITOR_RUNTIME`): fondo `#080908`, borde/hover oro `#f6d662`, radio 8/4 px, fuente mono.
- Vista previa y modales portados: clase `darkroom` / `theme="darkroom"`.
