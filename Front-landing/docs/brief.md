# Brief — Landing de Levertools (www.levertools.com)

## 1. Qué es Levertools

SaaS para **crear, publicar y optimizar funnels de marketing**. Combina un builder visual de landing pages con un asistente de IA (DeepSeek) que propone estructura, copy y bloques a partir de una idea escrita por el usuario. El foco es reducir el tiempo hasta la primera publicación: **de la idea al funnel publicado**.

## 2. Problema que resuelve

Lanzar una campaña exige una landing page que convierta. Hoy eso significa:

- Depender de un diseñador o desarrollador para cada página y cada cambio.
- Herramientas de funnels complejas, con demasiadas pantallas y configuración antes de ver algo publicado.
- Días perdidos entre briefing, diseño, maquetación, dominio y publicación; la campaña llega tarde.
- Sin una forma simple de conectar el formulario con el destino real del negocio (leads, pedidos Adcombo, eventos Meta Pixel) ni de medir qué funnel convierte.

## 3. Solución (mecanismo)

1. **Describe tu idea** — un prompt con la oferta, el público y el objetivo.
2. **La IA propone** — outline del funnel, copy, tema y bloques (editable; la IA es copiloto, no impone).
3. **Edita en el builder visual** — pasos, bloques, estilos, freeform en sandbox, preview fiel, autosave, undo/redo.
4. **Publica en tu dominio** — subdominio `*.levertools-sand.website` o dominio propio con TLS; captura leads y pedidos Adcombo; Meta Pixel; export estático ZIP; dashboard con visitantes, conversiones y top funnels.

## 4. Público

- **Emprendedor / pequeño negocio**: quiere captar leads o vender sin equipo técnico.
- **Marketer**: lanza y itera variantes rápido.
- **Agencia**: crea funnels para varios clientes con workspaces aislados y dominios propios.

## 5. Oferta y llamada a la acción

- **Precio comunicado**: **Gratis**. No inventar planes, cifras de facturación, testimonios, logos de clientes ni métricas de resultados.
- **CTA principal (único label repetido)**: `Crear mi cuenta gratis` (registro) → `https://app.levertools.com/register`.
- **CTA secundario (visualmente más discreto)**: `Iniciar sesión` → `https://app.levertools.com/login`.
- **Dominio de la landing**: `www.levertools.com`.
- **Idiomas**: español (por defecto), inglés y portugués (selector visible en la navbar).

## 6. Estructura de secciones y argumento

| # | Sección | Pregunta que responde | Contenido |
| --- | --- | --- | --- |
| 1 | Navbar | ¿Dónde estoy y qué hago? | Marca `L` + wordmark, anclas (Problema, Cómo funciona, Funciones, Casos de uso, FAQ), selector ES/EN/PT, `Iniciar sesión` y CTA oro `Crear mi cuenta gratis`. |
| 2 | Hero | ¿Qué es, para quién y qué gano? | Titular de resultado, subheadline (IA + builder + dominio propio + gratis), CTA principal + `Iniciar sesión`, señal honesta (`Gratis · Sin tarjeta · En español, inglés y portugués`) y captura real del producto en marco de consola. |
| 3 | Problema / tensión | ¿Entiende mi dolor? | Coste del status quo: diseñador/dev, herramientas complejas, días hasta publicar. |
| 4 | Cómo funciona | ¿Cómo lo consigo? | 4 pasos (idea → IA propone → editas → publicas) con mini-visual real. |
| 5 | Funciones / beneficios | ¿Qué incluye exactamente? | IA copiloto; builder visual (pasos, bloques, preview, autosave, undo); publicación y dominios con TLS; integraciones Adcombo + Meta Pixel + leads; dashboard con métricas; export estático. |
| 6 | Galería de producto | ¿Cómo se ve por dentro? | Capturas reales de Dashboard, Funnels, Builder, Dominios/Integraciones con pie de foto. |
| 7 | Casos de uso | ¿Es para alguien como yo? | Emprendedor, marketer, agencia. |
| 8 | Precio / oferta | ¿Cuánto cuesta? | Bloque `Gratis` con lo incluido y CTA principal. |
| 9 | FAQ | ¿Y si...? | ¿Necesito saber diseñar? ¿Puedo usar mi dominio? ¿La IA decide por mí? ¿Conecta Adcombo y Meta? ¿Puedo exportar? ¿Cuánto tarda? ¿Es realmente gratis? |
| 10 | CTA final + footer | ¿Qué hago ahora? | Repite `Crear mi cuenta gratis` + `Iniciar sesión`; enlaces legales/contacto y selector de idioma. |

## 7. Tono y copy

- Español natural, frases cortas, orientado a resultado; inglés y portugués equivalentes (no traducción literal rígida).
- Sin superlativos vacíos, sin emojis, sin promesas de resultados no demostradas.
- Un solo CTA principal repetido con el mismo label en todos los idiomas (`Crear mi cuenta gratis` / `Create my free account` / `Criar minha conta grátis`).
- Los términos de producto (`Funnels`, `Builder`, `Domains`, `Integrations`) se mantienen como en la app cuando aportan claridad.

## 8. Fuera de alcance

- No es la app ni incluye formulario de registro propio: los CTA llevan a `app.levertools.com`.
- Sin backend, sin cookies de sesión, sin pagos ni checkout.
- Sin blog, sin multi-página, sin testimonios o logos inventados.
- El frontend de la app (`Front/`), el backend (`Backend/`) y la infraestructura EC2 no se modifican.

## 9. Skills usadas (`.opencode/skills/`)

| Skill | Uso |
| --- | --- |
| `frontend-design` | Tokens y sistema visual "Consola nocturna". |
| `spectacular-ui` | Dirección de arte, composición y pulido. |
| `impeccable` / `impeccable-design` | Crítica visual y anti-slop. |
| `responsive-design` | 390 / 768 / 1440. |
| `microinteractions` | Estados, hover/focus y reveal accesible. |
| `frontend-performance` | LCP, fuentes, imágenes, presupuesto de bundle. |
| `react-best-practices`, `clean-code`, `ui-ux-design` | Componentes, estructura y microcopy. |
| `sales-landing-copywriting` | Copy de conversión ES/EN/PT. |
| `landing-art-direction` | Brief de dirección y momento de firma. |
| `funnel-landing-structure` | Orden de secciones como argumento. |
| `landing-conversion-audit` | Puerta de calidad final. |
| `taste-frontend`, `emil-design-eng`, `iconography-system` | Criterio visual, motion e iconos. |

No aplican `lever-landing-composition` ni `freeform-landing-contract`: esas skills son para el PageSchema/HTML que genera el producto para los funnels de clientes.
