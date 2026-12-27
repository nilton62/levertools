# Componentes

Inventario de componentes de la app. La API de cada uno sigue `react-best-practices`; el aspecto sigue `frontend-design` y la composición/pulido `spectacular-ui` + `impeccable`.

## Layout

| Componente | Responsabilidad |
| --- | --- |
| `AppShell` | Sidebar fija (248 px) + topbar (56 px) + contenido `max-w-[1320px]`; animación de entrada por ruta (`.rise-in`). |
| `Sidebar` | Marca oro + wordmark Bricolage, navegación con iconos lucide, estado activo en bloque oro con texto tinta, usuario y salir. |
| `Topbar` | Breadcrumb mono + título, usuario y avatar cuadrado; menú móvil. |
| `PageHeader` | Título Bricolage 44–64 px, descripción, acciones y filete inferior. |
| `AuthShell` | Split screen: panel `elevated` con titular grotesco gigante y palabra clave en oro + formulario sobre `bg`. |
| Tabs | Settings e Integrations: botones con subrayado de 2 px; activo `border-primary text-primary`. |

## UI primitives (`src/components/ui/`)

| Componente | Variantes / estados |
| --- | --- |
| `Button` | primary (oro → hover hueso), secondary, ghost, danger; sm/md/lg; loading, disabled, focus-visible. |
| `Input` / `Textarea` / `Select` | fondo `elevated`, hover borde oro/40, foco (borde oro + anillo), error, disabled. |
| `Field` | label 13 px, ayuda/error 12 px, `aria-describedby`/`role="alert"`. |
| `Card` | Panel `border border-border bg-surface rounded-card`, sin sombra. |
| `Badge` | Rectángulo 4 px mono 11 px en mayúsculas; neutral, success (menta), warning (ámbar), danger (coral), info (cobalto). |
| `Modal` | `size` sm/md/lg/xl/full; `theme` paper/darkroom (mismos tokens oscuros); título Bricolage 28 px, Escape, foco al panel, scroll bloqueado. |
| `ConfirmDialog` | Confirmación destructiva con `theme` para el builder; descripción en el cuerpo. |
| `EmptyState` | Panel discontinuo, icono suelto en oro, título display 24 px, descripción y acción. |
| `Skeleton` / `PageSkeleton` | Bloques pulsantes `bg-text/[0.07]`; esqueleto de página con tira de KPIs. |
| `CornerMarks` | Marcas de corte en L para marcos de canvas y vista previa. |

## Feature components

| Componente | Feature |
| --- | --- |
| Tira de KPIs | Dashboard: 4 celdas separadas por filetes, cifras Bricolage 48 px e iconos oro. |
| Ranking Top Funnels | Dashboard: lista con ordinales display, hover en oro. |
| `FunnelTable` / `FunnelCard` | Funnels: tabla ledger oscura con nombres display y acciones fantasma. |
| `CreateFunnelDialog` | Wizard de 2 pasos en modal `xl`; número de paso oro, secciones planas, opciones seleccionadas con borde/tinte oro. |
| `BuilderPage` | Cabecera `.darkroom` con marca `L` oro, nombre, estado de guardado y acciones; barra de pasos con activo oro. |
| `FreeformCanvas` | Toolbar (título display + toggle de dispositivo oro), paneles de bloques/inspector y canvas con `CornerMarks`. |
| `AiPanel` | Modal oscuro con prompt, skills y propuesta; opciones activas en oro. |
| `FreeformPreviewModal` | Portal `.darkroom` fullscreen con toggle de dispositivo oro y marco de corte. |
| `DomainTable` / `DnsInstructions` | Domains: tabla ledger y registros DNS mono. |
| `IntegrationCard` | Integrations: panel grande, icono oro junto al título display, datos mono y acciones. |
| `SettingsForm` | Settings: tabs con subrayado oro y hojas con secciones separadas por filetes. |

## Reglas de API

- Extiende props nativas (`ComponentPropsWithRef<'button'>`).
- Variantes con uniones tipadas, no booleanos combinados.
- `loading` bloquea doble envío.
- `disabled` muestra motivo cuando no es obvio.
- `ref` como prop en React 19; `forwardRef` en React 18.
- No exponer `className` sin `cn`/`tailwind-merge`.

## Estados obligatorios

- Botones: hover, focus-visible, pressed, disabled, loading.
- Inputs: hover, focus, error, disabled.
- Tablas: loading, empty, error, hover.
- Cards: hover solo si son clickeables.
- Modales: `aria-labelledby`, Escape, scroll bloqueado, foco al panel; los portales del builder con `theme="darkroom"`.
- Páginas: estado vacío, carga, error con reintento y éxito.

## Tema

- Mundo oscuro único "Consola nocturna": grafito + hueso + oro claro.
- Tokens y reglas completas: [`tokens.md`](tokens.md), `DESIGN.md` y `frontend-design`.

## Documentación

Cada componente reutilizable debe tener:

- Ejemplo de uso.
- Variantes.
- Estados.
- Notas de accesibilidad.
- Test de comportamiento si tiene lógica.
