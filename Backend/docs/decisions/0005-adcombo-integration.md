# ADR 0005 — Integración Adcombo Orders API v2

- **Estado**: aceptado
- **Fecha**: 2026-12-19
- **Área**: integraciones / landings / seguridad
- **Relacionado**: `requirements/02-api-contract.md`, `requirements/06-domains-integrations-ai.md`, `architecture/03-data-model.md`

## Contexto

Adcombo es una red CPA que permite crear pedidos desde una landing propia mediante su Orders API v2 (`GET /api/v2/order/create/`, `PUT /api/v2/order/update/`, `GET /api/v2/order/status/`, `POST /order/check_for_duplicate/`). La API requiere una `api_key` secreta y datos fijos de la oferta (`offer_id`, `country_code`, `price`, `ip`, ...), mientras que la landing recoge datos del cliente (`phone`, `name`, `email`, `address`, ...) y tracking.

Exponer la API key o llamar a Adcombo desde el navegador permitiría robar credenciales y manipular `offer_id`/`price`. Tampoco se puede acoplar el formulario a un backend concreto sin afectar la libertad del HTML freeform.

## Decisión

- La API key única se guarda cifrada con AES-256-GCM en `integration_credentials` usando `ENCRYPTION_KEY_B64`. Las ofertas múltiples viven en `adcombo_offers` (migración `005_adcombo_offers`; `integrations.config` de `004_integrations` queda como columna legacy), únicas por `(integration_id, adcombo_offer_id, country_code)` y con UUID interno para formularios.
- El backend expone `PUT /api/integrations/:id/adcombo` (API key), CRUD `GET|POST|PUT|DELETE /:id/adcombo/offers`, `POST /:id/adcombo/test`, `POST /:id/adcombo/status` y `GET /:id/adcombo/orders`.
- Los formularios freeform pueden marcarse con la acción `Adcombo` y una oferta seleccionada (patch `{ action: "/api/public/adcombo/orders", integration: "adcombo", offerId }`, materializado como `data-lt-adcombo-offer` + `action` con `?offer=<uuid>`). El runtime público intercepta el submit y envía los campos a `POST /api/public/adcombo/orders`; nunca llama directamente a `api.adcombo.com`.
- El backend valida funnel publicado e integración conectada, resuelve la oferta (si falta y hay una sola la usa; si hay varias devuelve 422), descarta campos manipulables (`offer_id`, `price`, `country_code`, `api_key`, `ip`), completa `req.ip`/`base_url`/`referrer`/`ext_in_id` y llama a Adcombo con timeout de 30 s sin reintento automático para evitar pedidos duplicados.
- Cada pedido se registra en `adcombo_orders` (creado/duplicado/en cola/error, `offer_id`, warnings, `adcombo_order_id`, `provider_status`, `ip_hash`). `is_double` se trata como éxito duplicado; los errores de Adcombo se mapean a mensajes en español.
- Se añaden `check-duplicate` (`offerId?`) y `update` (por UUID interno del pedido) para cubrir el resto de la Orders API sin exponer la API key.

## Alternativas

- **Llamar a Adcombo desde la landing**: rechazado por exposición de API key y manipulación de precio/offer.
- **Guardar API key en plaintext**: rechazado; se cifra y nunca se devuelve.
- **Crear un proveedor fijo de formulario en el HTML**: rechazado para mantener la libertad del HTML/CSS/JS generado; se usa una acción de integración editable.

## Consecuencias

### Positivas

- Seguridad: la API key solo existe descifrada en memoria del servidor; el cliente no puede alterar la oferta.
- Trazabilidad de pedidos, estados y errores por workspace/funnel.
- Funciona con cualquier landing freeform o bloque que use la acción Adcombo.
- Reutiliza `integration_credentials` y auditoría existentes.

### Negativas / riesgos

- `ENCRYPTION_KEY_B64` debe configurarse correctamente en producción; si falta, conectar Adcombo falla con `encryption_not_configured`.
- Adcombo rechaza IPs privadas (`Wrong IP address`): en producción debe configurarse `TRUST_PROXY` correctamente para obtener la IP pública del cliente; en local las pruebas usan mock de fetch.
- Los arrays JS destinados a columnas JSONB (como `warnings`) deben serializarse con `JSON.stringify`: node-postgres los envía como arrays PostgreSQL y el insert falla con `invalid input syntax for type json` después de que Adcombo ya creó la orden. El endpoint público lo corrige y debe mantenerse en cualquier escritura nueva a `adcombo_orders`.
- `price`/`currency` deben coincidir con la oferta real de Adcombo; una discrepancia genera un warning de Adcombo (`price: this price differs from the offer's price`) aunque el pedido puede crearse con el precio de la oferta.
- Sin reintento automático en `create`: un timeout puede dejar el pedido en estado incierto; el `ext_in_id` y la consulta de estado permiten conciliarlo.
- Los límites de Adcombo (`status`: 200 req/10 min, máximo 500 pedidos) condicionan la sincronización y deben respetarse en jobs futuros.
