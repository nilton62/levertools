# Costos y cuotas relevantes

> Estimaciones orientativas para la arquitectura inicial; los precios y la elegibilidad de cargos varían por región y deben verificarse en la calculadora/pricing de AWS antes de aprobar producción (cuotas verificadas 2026-12-21; diseño de costos actualizado 2026-12-23).

## Cuotas actuales de la cuenta (CloudFront)

| Cuota | Valor actual | Ajustable |
| --- | --- | --- |
| Multi-tenant distributions por cuenta | 500 | Sí |
| Distribution tenants por cuenta | 1.000.000 | Sí |
| Connection groups por cuenta | 100 | Sí |
| Distribution tenants por connection group | 1.000.000 | No |
| Connection functions por cuenta | 100 | Sí |
| CloudFront Functions por cuenta | 100 | Sí |
| Distributions asociadas a una misma función | 100 | Sí |
| Cache policies por cuenta | 20 | Sí |
| Response headers policies por cuenta | 20 | Sí |
| Origin request policies por cuenta | 20 | Sí |
| Origin access controls por cuenta | 100 | Sí |
| Distributions por cuenta (total) | 500 | Sí |
| Origins por distribution | 100 | Sí |
| Cache behaviors por distribution | 75 | Sí |
| Alternate domain names por distribution | 100 | Sí |
| Distributions asociadas a una misma cache policy | 100 | Sí |
| Distributions asociadas a un mismo OAC | 100 | Sí |

- La arquitectura inicial consume **1 MTD, 1 connection group, 2 cache policies, 1 response headers policy, 1 función, 1 OAC y 1 distribución base**; queda muy por debajo de las cuotas.
- ACM: las cuotas de certificados por cuenta/región se consultan en Fase 3 si se requiere más de un certificado compartido; para CloudFront el wildcard y los certificados de tenants gestionados se emiten en `us-east-1`.
- S3: sin límite práctico de buckets/objetos para este caso; se recomienda lifecycle.
- Route 53: no se usa (DNS en Cloudflare/Namecheap).

## Estimación de costos (arquitectura inicial)

### Componentes facturables

| Servicio | Cargo principal | Observación |
| --- | --- | --- |
| CloudFront | Transferencia de datos de salida + requests HTTP/HTTPS + funciones | Precios por región de borde y volumen; el tráfico desde S3 a CloudFront no se cobra como transferencia de salida de S3 cuando se usa OAC. |
| CloudFront Functions | Invocaciones | Primeras 2M invocaciones/mes sin cargo (siempre gratis); luego ~$0.10 por millón. |
| Invalidaciones | Rutas de invalidación | Primeras 1,000 rutas/mes sin cargo; luego ~$0.005 por ruta (verificar pricing vigente). Por eso se invalidan solo rutas HTML por tenant. |
| S3 (funnels + assets, `us-east-2`) | Almacenamiento Standard + requests PUT/GET/LIST | Almacenamiento ~$0.023/GB-mes (primeros 50 TB en us-east-1; verificar us-east-2). |
| S3 (estado Terraform, `us-east-2`) | Almacenamiento mínimo + requests | Despreciable (< $1/mes). |
| **EC2 backend** (`us-east-2`) | Instancia + EBS + IP elástica + snapshots | Una instancia t4g.small/large o similar (≈ $12–25/mes on-demand; Savings Plans/Spot opcional); EBS gp3 20–30 GB ≈ $2–3/mes; IP elástica sin cargo mientras está asociada. |
| ACM (certificados públicos) | Sin cargo | Wildcard `*.levertools-sand.website` y certificados gestionados de CloudFront. |
| Let's Encrypt (Caddy) | Sin cargo | TLS de `api.levertools.com` en la EC2. |
| Cloudflare Pages / Cloudflare DNS | Según plan de Cloudflare | Frontend `app.levertools.com`; DNS de `levertools.com`. No es costo AWS. |
| Namecheap | Registro/renovación de `levertools-sand.website` | No es costo AWS; DNS incluido. |
| CloudFront SaaS Manager | Sin cargo fijo separado identificado en la documentación revisada | El consumo de las distribuciones/tenants se factura como CloudFront; confirmar en pricing vigente. |
| Servicios AWS no usados inicialmente | — | Sin ALB (~$16–20/mes), ECS/Fargate, RDS, NAT Gateway (~$32/mes), ECR ni WAF/Origin Shield/Anycast; se evitan en la primera etapa (ADR 0007). |

### Escenarios orientativos (supuestos)

Supuesto: landing promedio ~300 KB transferidos por visita (HTML+CSS+JS+imágenes cacheadas) y ~8 requests por visita; tráfico concentrado en US/Europa; precios de lista aproximados de CloudFront (~$0.085/GB primeros 10 TB, ~$0.010 por 10,000 requests HTTPS; varían por región). No incluye cargos de dominio/Cloudflare/Namecheap ni tráfico de la API del backend.

| Escenario | Visitas/mes | GB/mes | Requests/mes | CloudFront estimado* | S3 + estado | EC2 backend | Total aproximado** |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lanzamiento | 10.000 | ~3 GB | ~80.000 | $0 (free tier si aplica) – ~$1 | < $1 | ~$15–25 | **≈ $16–27/mes** |
| Crecimiento | 100.000 | ~30 GB | ~800.000 | $0–$5 | < $1 | ~$15–25 | **≈ $17–31/mes** |
| Escala media | 1.000.000 | ~300 GB | ~8.000.000 | ~$26–35 (sin free tier) | ~$1–2 | ~$15–25 | **≈ $42–62/mes** |

\* El free tier de CloudFront (1 TB de salida y 10M requests HTTP/HTTPS al mes) puede aplicar según la cuenta; verificar elegibilidad. La cuenta está en Paid plan; los créditos restantes se aplican a la facturación hasta agotarse.
\*\* El frontend en Cloudflare Pages/Cloudflare DNS y el dominio en Namecheap tienen su propio costo fuera de AWS (según planes contratados).

### Ejemplo de cálculo (1M visitas, sin free tier)

- Tránsito: 300 GB × ~$0.085/GB ≈ **$25.50**.
- Requests: 8M / 10.000 × ~$0.010 ≈ **$8.00**.
- CloudFront Functions: 8M invocaciones − 2M gratis = 6M × $0.10/M ≈ **$0.60**.
- S3 almacenamiento (p. ej. 5 GB) + requests PUT/GET: **≈ $1–2**.
- Invalidaciones: si se mantiene < 1,000 rutas/mes → **$0**.
- EC2 backend + EBS + snapshots: **≈ $15–25**.
- **Total ≈ $50–61/mes** antes de otros servicios.

### Controles de costo

- Cache policies agresivas para assets con hash y TTL corto para HTML para maximizar hit ratio.
- Invalidaciones dirigidas por tenant y solo HTML; evitar `/*`.
- Sin WAF, Origin Shield, Anycast, ALB, ECS, RDS, NAT ni ECR en la fase inicial.
- Lifecycle en S3 para versiones noncurrent y limpieza de assets huérfanos desde el backend.
- Spend limit en AWS Settings + alarma de AWS Budgets (p. ej. USD 20–50/mes) y revisión mensual de métricas de CloudFront/S3/EC2.
- Comprimir en el borde (Gzip/Brotli) y evitar assets innecesariamente pesados en el export.
- Apagar/redimensionar la EC2 en desarrollo si no se usa; snapshots EBS con retención acotada.
