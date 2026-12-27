# Integrations

- **Ruta**: `/integrations`
- **Objetivo**: conectar Facebook Meta y Adcombo (red CPA) al workspace.
- **Prioridad**: media.

## Layout

- PageHeader: “Integrations”.
- Filtros por categoría: `Todas`, `Publicidad`, `Redes CPA`.
- Grid de cards.
- Modal de desconexión.

## Cards

- Nombre y descripción corta.
- Categoría legible (`Publicidad` / `Redes CPA`).
- Estado: `available`, `connected`, `error`.
- Acción: “Conectar”, “Desconectar” o “Reintentar”.

## Integraciones del MVP

- **Facebook Meta** (`meta-pixel`, categoría `publicidad`): Facebook Pixel, Conversions API y campañas de Meta.
  - Sin botón Conectar/Desconectar: la configuración son los propios píxeles.
  - Botón **Píxeles (N)** abre modal CRUD para añadir, editar y eliminar varios píxeles (`label` + `pixelId` numérico 5–30 dígitos). La card muestra cuántos píxeles hay y un resumen de los IDs.
  - El estado se deriva: `connected` si hay al menos un píxel y `available` si no hay ninguno.
- **Adcombo** (`adcombo`, categoría `cpa` / Redes CPA): ofertas, afiliados y conversiones de Adcombo.
  - **API key única** por workspace: modal de API key (password, cifrada en servidor, nunca se devuelve) con `Probar conexión`.
  - **CRUD de ofertas**: botón `Ofertas (N)` abre modal para listar, crear, editar y eliminar múltiples ofertas (label, `offer_id`, `country_code` ISO2, `price`, `currency`, `variant_id`, `shipment_price`, `policy_url`, `subacc*`, UTMs). Duplicados offer_id+país se rechazan.
  - `Cambiar API key`, `Pedidos` (listado de `adcombo_orders` con oferta + sincronizar estados últimos 7 días) y `Desconectar`.
  - La card resume si hay API key, cuántas ofertas hay y las primeras ofertas configuradas; avisa si hay API key sin ofertas.
  - La API key se guarda cifrada en servidor; cada formulario de landing elige una oferta y el backend crea el pedido.

## Estados

- **loading**: skeleton de cards.
- **empty filtrado**: “No hay integraciones en esta categoría”.
- **connecting**: spinner en la card.
- **connected**: badge + fecha.
- **error**: reintentar y detalle.
- **sin permiso**: solo lectura.

## Datos mock

- Facebook Meta disponible.
- Adcombo disponible.

## Copy

- Título: “Integrations”.
- Descripción: “Conecta Facebook Meta y Adcombo (red CPA) para medir y optimizar tus funnels.”
- CTA: “Conectar” / “Desconectar”.
- Error: “No pudimos conectar la integración. Revisa los permisos”.
- Desconectar: “Se perderá la conexión, no tus datos históricos”.

## Accesibilidad

- Cards con título y estado legibles.
- Botones con label específico (“Conectar Adcombo”).
- Modal con foco atrapado y Escape.

## Criterios de aceptación

- [ ] Grid se ve con las dos integraciones.
- [ ] Conectar simula OAuth y cambia a connected.
- [ ] Desconectar pide confirmación.
- [ ] Filtros funcionan.
- [ ] Empty y error cubiertos.
