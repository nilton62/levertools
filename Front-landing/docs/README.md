# Front-landing — Documentación

Landing de marketing de **Levertools** (React + Vite + TypeScript + Tailwind v4), independiente de `Front/` y del stack Docker/EC2 del backend.

## Índice

| Documento | Contenido |
| --- | --- |
| [`brief.md`](brief.md) | Objetivo, público, posicionamiento, oferta, CTA, estructura de secciones y copy maestro (ES/EN/PT). |
| [`design.md`](design.md) | Dirección de arte "Consola nocturna", tokens, tipografía, componentes, motion y uso de capturas reales. |
| [`i18n.md`](i18n.md) | Idiomas (español, inglés, portugués), estrategia de traducción, detección, persistencia y SEO. |
| [`changelog.md`](changelog.md) | Registro de cambios de la landing. |

## Datos clave

- **Dominio**: `www.levertools.com` (Cloudflare Workers Static Assets, `levertools-landing`).
- **Objetivo de conversión**: registro o inicio de sesión en la app → `https://app.levertools.com/register` / `https://app.levertools.com/login`.
- **Precio**: **Gratis** (copy honesto, sin planes inventados ni billing).
- **Idiomas**: español (por defecto), inglés y portugués.
- **Diseño**: mismo sistema visual que `Front/` ("Consola nocturna"), fuentes self-hosted y capturas reales de la aplicación.
- **Skills**: copiadas en `.opencode/skills/` (ver tabla en `brief.md`).
