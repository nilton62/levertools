# Flujo: conectar dominio

Pantalla: [Domains](../screens/domains.md).

```mermaid
flowchart TD
  A[/domains] --> B[Conectar dominio]
  B --> C[Ingresar hostname]
  C --> D{¿Formato válido?}
  D -- No --> E[Error de formato]
  E --> C
  D -- Sí --> F[Crear dominio pending]
  F --> G[Mostrar registros DNS]
  G --> H[Copiar registros]
  H --> I[Verificar]
  I --> J{¿DNS mock válido?}
  J -- No --> K[Estado error + instrucciones]
  K --> I
  J -- Sí --> L[Estado active]
  L --> M[Marcar principal]
```

## Pasos

1. Agregar hostname (`app.sudominio.com`).
2. Mostrar CNAME/A y TTL.
3. Copiar con feedback.
4. Verificar (mock con latencia).
5. Activar y opcionalmente marcar principal.

## Validaciones

- Formato de dominio.
- No duplicado en el workspace.
- No puede ser el dominio de Levertools.
- Solo un principal.

## Estados

- pending, verifying, active, error.
- Error: DNS no encontrado, con reintento.
- Empty: sin dominios.

## Reglas

- No eliminar un dominio principal sin elegir otro.
- No publicar funnels con dominio en error.
- Las instrucciones DNS deben ser copiables y accesibles.

## Criterios de aceptación

- [ ] Agregar dominio crea pending.
- [ ] Verificar cambia a active.
- [ ] Error muestra instrucciones.
- [ ] Solo un principal.
- [ ] Confirmación al eliminar.

## Actualización 2026-12-23

- El builder permite elegir dominio activo o subdominio Levertools antes de publicar; la URL resultante es `https://{slug}.levertools-sand.website` o `https://www.{dominio}`.
- Publicar guarda primero el funnel y luego llama a `POST /api/funnels/:id/publish`; los errores del backend se muestran en pantalla.
- Dominios: al agregar `midominio.com` o `www.midominio.com` se muestra el canónico `www` y registros CloudFront (CNAME www, ALIAS/TXT apex si se activa la redirección 301, TXT de verificación); verificar crea el tenant con certificado gestionado y el estado `verifying` se actualiza automáticamente.

- Subdominios de plataforma: en Domains se puede crear un subdominio de `levertools-sand.website` (por ejemplo `promo`) sin configurar DNS; en el builder aparece agrupado en **Subdominios Levertools** junto a **Dominios personalizados**, además de la opción automática `{slug}.levertools-sand.website`.
