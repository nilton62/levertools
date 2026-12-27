# ADR 0002 — Proveedor IA DeepSeek

- **Estado**: aceptado
- **Fecha**: 2026-12-12
- **Área**: IA / generación de landing
- **Relacionado**: `requirements/06-domains-integrations-ai.md`, `requirements/02-api-contract.md`

## Contexto

El builder necesita generar una landing (`name`, `themeId`, `blocks`) a partir de un prompt, respetando el contrato de `Front` y sin exponer claves en el navegador. El entorno dispone de `BUILDER_IA_DEEPSEEK`.

DeepSeek ofrece una API compatible con OpenAI:

- Base URL: `https://api.deepseek.com`
- Modelo actual: `deepseek-flash`
- JSON Output: `response_format: { type: "json_object" }`
- El modo JSON exige la palabra "json" en el prompt y puede devolver contenido vacío si se trunca; hay que reintentar y validar.

## Decisión

- Implementar `deepseek` como proveedor principal opcional.
- Usar el SDK `openai` con `baseURL` de DeepSeek y `apiKey: BUILDER_IA_DEEPSEEK`.
- Modelo configurable con `AI_MODEL`, por defecto `deepseek-flash`.
- Deshabilitar thinking (`thinking: { type: "disabled" }`) para evitar que los tokens de razonamiento consuman el presupuesto del JSON.
- Usar JSON mode, timeout de 60 s, `max_tokens: 4096`, un reintento acotado y validación Zod.
- Normalizar alias de bloques generados (`features`, `header`, `testimonials`, etc.) antes de validar.
- Exponer:
  - `POST /api/ai/landing` — usa `AI_PROVIDER`.
  - `POST /api/ai/landing/deepseek` — fuerza DeepSeek.
- Mantener `mock` como fallback de desarrollo si no hay proveedor configurado.

## Consecuencias

### Positivas

- Generación real sin claves en el frontend.
- Contrato compatible con el builder y con la ruta existente.
- Validación y normalización evitan que un LLM rompa el schema.

### Negativas / riesgos

- Dependencia de disponibilidad/coste de DeepSeek.
- El modelo puede elegir tipos de bloque no exactos; se mitiga con prompt, alias y validación.
- El contenido generado sigue requiriendo revisión humana.
- El prompt se persiste para auditoría; aplicar retención y acceso restringido.

## Alternativas

- OpenAI directo: soportado, pero el entorno actual provee DeepSeek.
- Generación solo mock: descartado para producción.
- Generar HTML/CSS libre: rechazado por seguridad, XSS y paridad del renderer.

## Revisión

Revisar si DeepSeek cambia modelos/JSON mode, si el coste se dispara, o si se añade un segundo proveedor con fallback automático.
