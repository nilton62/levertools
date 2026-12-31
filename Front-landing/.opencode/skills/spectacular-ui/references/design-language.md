# Lenguaje visual operativo

## Tokens semánticos (usar siempre)

| Rol | Clase Tailwind | Token |
|---|---|---|
| Fondo grafito | `bg-bg` | `--color-bg` |
| Zona hundida / inputs | `bg-elevated` | `--color-elevated` |
| Panel / card | `bg-surface` | `--color-surface` |
| Panel de modal | `bg-surface-solid` | `--color-surface-solid` |
| Filete | `border-border` | `--color-border` |
| Scrim | `bg-overlay` | `--color-overlay` |
| Texto principal | `text-text` | `--color-text` |
| Texto secundario | `text-muted` | `--color-muted` |
| Metadatos | `text-subtle` | `--color-subtle` |
| Acción / foco / selección | `bg-primary`, `text-primary`, `border-primary` | `--color-primary` (oro claro) |
| Texto sobre oro | `text-on-primary` | `--color-on-primary` |
| Info | `text-accent`, `bg-accent/10` | `--color-accent` (cobalto) |
| Éxito / aviso / error | `text-success`, `text-warning`, `text-danger` | menta / ámbar / coral |

Mundo oscuro único: `.darkroom` marca el builder y los overlays portados, pero no cambia los tokens. Los modales portados desde el builder usan `theme="darkroom"`.

## Tipografía

- Título de página: `font-display text-[2.75rem] leading-[0.92] tracking-[-0.03em] text-text lg:text-[4rem]`. Sin gradiente ni itálica.
- Título de modal: `font-display text-[28px] leading-[1.05] text-text`.
- Título de panel: `font-display text-2xl leading-none text-text`; card título `font-display text-xl leading-tight`.
- Cifras KPI: `font-display text-[3rem] leading-none tabular`.
- Cuerpo: `text-sm leading-relaxed text-muted` con `max-w-[68ch]` en párrafos.
- Metadatos: `font-mono text-xs text-subtle` (nunca por debajo de 12 px en datos; 11 px solo en etiquetas cortas en mayúsculas).
- El oro se reserva a acciones, selección, foco, enlaces y énfasis puntual (palabra clave del hero).

## Recetas

### Panel (Card)
`rounded-card border border-border bg-surface` — sin sombra. Padding `p-5` o `p-6`/`p-8`. Si necesitas separar zonas, usa `divide-y divide-border` o filetes, no cards anidadas.

### Botones
- Primario: `bg-primary text-on-primary hover:bg-text hover:text-bg`.
- Secundario: `border border-border bg-surface text-text hover:border-primary/60 hover:bg-surface-solid`.
- Ghost: `text-muted hover:bg-text/[0.06] hover:text-text`.
- Danger: `border border-danger/45 bg-danger/10 text-danger hover:bg-danger/15`.
- Tamaños: sm 36 px, md 40 px, lg 44 px. Foco: `focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bg`.

### Campos
`bg-elevated border border-border rounded-control` con hover `border-primary/40` y foco `border-primary ring-2 ring-primary/25`. Error: `border-danger` + `<p role="alert">`. Label de 13 px, ayuda de 12 px.

### Tags de estado (Badge)
Rectángulo `rounded-[4px] border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em]` con el tono (success/info/warning/danger/neutral) en texto, borde y fondo al 8–10 %.

### Tabs
Botones `-mb-px border-b-2 pb-3 text-[13px] font-medium`; activo `border-primary text-primary`, inactivo `border-transparent text-muted hover:text-text`.

### Tablas ledger
Contenedor `overflow-hidden rounded-card border border-border bg-surface`; `thead` `bg-elevated/60 border-b border-border`; celdas `px-5 py-4`; filas `border-t border-border/70 hover:bg-text/[0.03]`. Nombre en `font-display text-xl`; slug en `font-mono text-xs text-subtle`.

### Marcas de corte (wrapper de canvas)
Usa `CornerMarks` alrededor del iframe del builder o de la vista previa. No lo uses en cards normales ni en auth.

### Layout de página
`<div className="space-y-8">`, `PageHeader` con filete inferior (`border-b border-border pb-6`), secciones separadas 32 px, grupos internos 8–12 px. Ancho máximo de contenido `max-w-[1320px]` en el shell.

## Firma por superficie

| Superficie | Modo | Momento firma | Anti-referencia |
|---|---|---|---|
| Auth | Persuade / Operate | Panel grafito con titular gigante y palabra clave en oro; formulario limpio a la derecha | Card centrada con blobs o fondo claro editorial |
| Dashboard | Operate | Tira de KPIs con cifras Bricolage de 48 px e iconos oro; ranking con ordinales display | Cuatro cards idénticas con glow |
| Funnels | Operate | Tabla ledger oscura con nombres display y acciones fantasma | Tabla gris con pills de colores |
| Wizard crear funnel | Operate | Modal ancho en dos pasos con número oro, secciones planas y opciones con borde/tinte oro | Formulario largo en card estrecha |
| Builder | Experience | Pasos y toggles oro, marcos de corte, iframe blanco como única luz | Chrome neón compitiendo con la landing |
| Integraciones | Operate | Paneles grandes con nombre display, icono oro junto al título y datos mono | Cards de catálogo con icon-tiles decorativos |
| Dominios / Settings | Operate | Tabla/hojas oscuras limpias, tabs con subrayado oro | Formularios apilados en cards anidadas |

## Builder

- Contenedor raíz: `<div className="darkroom ... bg-bg text-text">`.
- El modal de vista previa (`createPortal`) incluye `darkroom` en su raíz; los modales del builder usan `theme="darkroom"`.
- El iframe de la landing conserva su propio fondo (normalmente blanco): es la única superficie clara del builder.
- Evita `slate-*`, `sky-*`, `white/10`, `bg-black/*` y hex: usa tokens semánticos (salvo los colores del runtime inyectado en el iframe, que replican oro `#f6d662` y grafito `#080908`).
- En 1024–1279 px los paneles se apilan y el `main` hace scroll; en `xl` la rejilla ocupa el alto completo con scroll interno por panel.
