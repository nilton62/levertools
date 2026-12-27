# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Emprendedores, marketers de performance y agencias pequeñas que crean y publican funnels de captación y venta sin equipo de diseño. Trabajan desde escritorio en sesiones de producción (crear, editar, previsualizar, publicar) y consultan el estado en móvil.

## Product Purpose

Levertools es un estudio de funnels asistido por IA: convierte un prompt y una oferta (Adcombo) en un funnel completo de páginas libres HTML/CSS/JS, editables visualmente en el builder, publicables en URL pública o dominio propio y medibles con Meta Pixel. El éxito es el primer funnel publicado rápido y sin fricción técnica.

## Positioning

La IA no encaja el funnel en plantillas ni bloques rígidos: genera diseño original y lo deja editable pieza por pieza (texto, imagen, video, enlaces, formularios, estilos y paleta global) dentro de un iframe aislado. La integración con Adcombo y Meta Pixel está en el flujo de creación, no como añadido.

## Operating Context

- El usuario crea un funnel desde un wizard (integración CPA, estructura, píxel, prompt, skills, referencias opcionales) y aterriza en el builder.
- En el builder alterna entre pasos, edita bloques detectados por el backend, ajusta la paleta global y previsualiza en desktop, tablet y móvil.
- Las páginas públicas se sirven por paso (`/p/:slug?step=N`) con formularios Adcombo y Meta Pixel inyectado.
- La app se conecta al backend en `../Backend` vía `/api`; la sesión es cookie HttpOnly y las mutaciones llevan CSRF.

## Capabilities and Constraints

- Stack fijo: React 19, Vite, TypeScript estricto, Tailwind CSS v4, React Query, React Router, React Hook Form + Zod.
- El HTML/JS de las landings generadas nunca se inyecta en el DOM de la app: vive en un iframe `sandbox="allow-scripts allow-forms"`.
- El builder y la vista previa son pantallas completas fuera del `AppShell`.
- No hay lint, runner de tests ni CI en el frontend todavía; la verificación es `npm run typecheck` y `npm run build`.
- El copy de producto está en español; los identificadores y claves JSON en inglés.
- El backend es la frontera de seguridad: permisos, credenciales y validación de integraciones viven allí.

## Brand Commitments

- Nombre: Levertools. Tono de producto: directo y en español.
- Interfaz oscura tipo consola de performance con acento oro claro; la landing generada es la protagonista del canvas y el chrome de la app no compite con ella.

## Evidence on Hand

- Producto y alcance: `docs/product/vision.md`, `docs/product/scope.md`, `docs/product/personas.md`.
- Sistema de diseño y pantallas: `docs/design/`, `docs/builder/`.
- Contrato de API: `../Backend/docs/requirements/02-api-contract.md` y `src/lib/api/`.
- Assets: logotipo tipográfico `L` y fuentes locales en `public/fonts/`.
- No existen testimonios, clientes reales ni métricas de marketing verificadas: no inventarlos.

## Product Principles

1. El prompt se convierte en un funnel publicable sin configuración innecesaria.
2. La IA propone y el usuario mantiene el control total de cada pieza.
3. El diseño generado manda; la interfaz de la app es una herramienta de precisión.
4. Cada acción destructiva se confirma y cada estado (vacío, carga, error, éxito) se diseña.
5. Teclado, foco visible, contraste AA y móvil para consulta son requisitos, no extras.

## Accessibility & Inclusion

- Contraste WCAG AA mínimo (4.5:1 cuerpo, 3:1 texto grande y controles).
- Foco visible con anillo de acento; nunca `outline: none` sin reemplazo.
- Movimiento respetuoso con `prefers-reduced-motion`.
- Controles con nombre accesible y estados anunciados (`aria-current`, `aria-pressed`, `role="alert"`, `role="status"`).
