# Design

Fuente de verdad del diseño de Levertools. Los originales de bocetos viven aquí; `public/` solo contiene assets que la app sirve en runtime.

## Estructura

```text
docs/design/
├── README.md
├── information-architecture.md
├── navigation.md
├── domain-model.md
├── screens/
├── flows/
├── design-system/
├── decisions/
├── sketches/
└── exports/
```

## Índice

### Producto y arquitectura

- [Arquitectura de información](information-architecture.md)
- [Navegación](navigation.md)
- [Modelo de dominio](domain-model.md)
- [Documentación del builder](../builder/README.md)

### Pantallas

- [Índice de pantallas](screens/README.md)
- [Register](screens/auth-register.md)
- [Verify email](screens/auth-verify-email.md)
- [Login](screens/auth-login.md)
- [Forgot password](screens/auth-forgot-password.md)
- [Reset password](screens/auth-reset-password.md)
- [Dashboard](screens/dashboard.md)
- [Funnels](screens/funnels-list.md)
- [Funnel Builder](screens/funnel-builder.md)
- [Domains](screens/domains.md)
- [Integrations](screens/integrations.md)
- [Settings](screens/settings.md)

### Flujos

- [Índice de flujos](flows/README.md)
- [Auth](flows/auth.md)
- [Crear funnel](flows/create-funnel.md)
- [Builder](flows/builder.md)
- [Asistente IA](flows/ai-assistant.md)
- [Publicar funnel](flows/publish-funnel.md)
- [Conectar dominio](flows/connect-domain.md)
- [Conectar integración](flows/integration.md)

### Sistema de diseño

- [Tokens](design-system/tokens.md)
- [Componentes](design-system/components.md)
- [Contenido y copy](design-system/content.md)

### Decisiones

- [0001 — Stack](decisions/0001-stack.md)
- [0002 — Datos mock](decisions/0002-mock-data.md)
- [0003 — Builder y editor](decisions/0003-builder-architecture.md)

## Convención de nombres de bocetos

```text
<NN>-<flujo>-<pantalla>-<estado>-<viewport>.<ext>
```

- Estados: `default`, `loading`, `empty`, `error`, `success`, `disabled`.
- Viewports: `mobile`, `tablet`, `desktop`.
- Minúsculas, kebab-case, sin espacios ni acentos.

## Índice de bocetos

| Archivo | Flujo | Pantalla | Estado | Viewport | Implementación | Notas |
| --- | --- | --- | --- | --- | --- | --- |
| `sketches/01-core-screens/01-dashboard-funnels-default-desktop.png` | Core | Dashboard + Funnels | default | desktop | Pendiente (`src/features/dashboard`, `src/features/funnels`) | Tablero con navegación, Dashboard, lista de Funnels, alta de Funnel y una referencia visual externa. |

## Notas del boceto original

- Sidebar: Dashboard, Funnels, Domains, Integrations, Settings, Salir.
- Dashboard: cards de Conversions y Top Funnels.
- Funnels: lista con Ver, Editar, Eliminar, Duplicar y analítica; CTA “+ CREAR FUNNEL”.
- Alta de Funnel: estado vacío con prompt “¿Describe tu idea de como seria tu funnel?”.
- El 4.º panel es una referencia visual externa, no una pantalla del producto.

## Pendientes

- Variantes mobile y tablet de cada pantalla.
- Bocetos de estados `loading`, `empty`, `error`, `success` y `disabled`.
- Wireframes del builder y del panel IA.
- Mapear la referencia visual a los tokens de `design-system/tokens.md`.
- Enlazar cada pantalla con su feature real cuando exista `src/features/*`.

## Uso por agentes

1. Leer este README, `DESIGN.md` (raíz) y la pantalla/flujo correspondiente antes de implementar.
2. Los bocetos de `sketches/` son referencia histórica de layout y contenido; la identidad visual vigente es **"Consola nocturna"** (`DESIGN.md`) y prevalece sobre ellos.
3. La dirección de arte, composición y pulido se rigen por `spectacular-ui`; tokens, tipografía y componentes por `design-system/` y `frontend-design`; la crítica y el detector por `impeccable`.
4. Los flujos, estados y copy se rigen por `ui-ux-design`; el movimiento por `microinteractions`.
5. La adaptación responsive se rige por `responsive-design`.
6. El mundo es oscuro en toda la app; el builder y la vista previa se marcan con `.darkroom` y la landing generada es la única superficie clara del canvas.
7. No mover los originales a `.opencode/skills/` ni a `public/`.
