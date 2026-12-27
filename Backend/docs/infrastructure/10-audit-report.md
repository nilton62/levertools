# Fase 1 — Informe de auditoría AWS

- **Fecha**: 2026-12-21 (auditoría inicial) · **Revalidación**: 2026-12-23
- **Cuenta AWS**: `024902988681`
- **Organización**: `o-ui1xd43tr8` (management account `427056511401`)
- **Identidad usada**: `arn:aws:iam::024902988681:user/levertools-agent` (perfil local `levertools`)
- **Región seleccionada del proyecto**: `us-east-2` (Ohio)
- **Alcance**: solo lectura. No se creó, modificó ni eliminó ningún recurso AWS.
- **Herramienta**: AWS CLI v2.44.5 (`C:\Users\nilto\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe`), perfil `levertools` en `~/.aws` (creado desde `Backend/.env`).

## Resumen ejecutivo (actualizado 2026-12-23)

La cuenta `024902988681` sigue **vacía de infraestructura de LeverTools**: 0 buckets S3, 0 Distribution Tenants, 0 Connection Groups, 0 certificados ACM en `us-east-1`, 0 hosted zones en Route 53 y 0 políticas CloudFront personalizadas. No hay conflictos con recursos existentes.

**Hallazgo clave corregido**: las denegaciones de S3 y CloudFormation observadas en `us-east-1` **no provienen del `FreeTierSCP`**, sino de la **SCP administrada por AWS de restricción regional** del nuevo AWS experience. La cuenta ya no está en Free plan (evidencia de Paid account plan); la SCP regional sigue activa y es la que deniega las acciones regionales fuera de `us-east-2`.

- La SCP reportada por CloudFormation cambió de ARN: `p-br3cl57s` → `p-08a81tt2` (`arn:aws:organizations::427056511401:policy/o-ui1xd43tr8/service_control_policy/p-08a81tt2`).
- En **`us-east-2`** la SCP no deniega S3/CloudFormation/EC2; las mutaciones aparecen como `implicitDeny` porque `levertools-agent` solo tiene `ReadOnlyAccess`.
- En **`us-east-1`** solo se permiten servicios globales/particionales (`cloudfront:*`, `acm:*`, `route53:*`, `iam:*`, `sts:*`, `organizations:*` lectura, `s3:ListAllMyBuckets`, `s3:GetBucketLocation`).
- **Bloqueo real para Fase 3**: IAM. `levertools-agent` solo tiene `ReadOnlyAccess`, sin MFA y con una clave de acceso de larga duración.
- La cuenta tiene evidencia de **Paid account plan**; **Advanced AWS features** no está activado (las APIs de políticas de la organización siguen sin ser accesibles desde la cuenta de proyecto).

El detalle del análisis de plan/SCP está en [`15-aws-account-plan-analysis.md`](15-aws-account-plan-analysis.md).

## Identidad y permisos

| Comprobación | Resultado (2026-12-23) |
| --- | --- |
| `sts get-caller-identity` | Cuenta `024902988681`, usuario `arn:aws:iam::024902988681:user/levertools-agent`. |
| `iam get-user` | Creado `2026-12-21T03:06:21Z`, sin permissions boundary visible. |
| Políticas adjuntas | Solo `ReadOnlyAccess` (`arn:aws:iam::aws:policy/ReadOnlyAccess`). |
| Políticas inline / grupos | Ninguno. |
| MFA | 0 dispositivos (`MFADevices: 0`). |
| Claves de acceso | 1 activa, creada `2026-12-21T03:10:16Z`. |
| Políticas locales / roles LeverTools | Ninguno. |
| Statements `Deny` en `ReadOnlyAccess` | 0 (las denegaciones explícitas de S3/CloudFormation provienen de la SCP). |

### Simulación de acciones (`iam simulate-principal-policy`)

| Acción | `us-east-1` | `us-east-2` (región del proyecto) | `us-west-2` / `eu-west-1` |
| --- | --- | --- | --- |
| `s3:CreateBucket`, `s3:PutObject`, `s3:DeleteObject` | `explicitDeny` | `implicitDeny` (SCP no bloquea; falta allow IAM) | `explicitDeny` |
| `s3:GetObject`, `s3:ListBucket` | `explicitDeny` | `allowed` (por `ReadOnlyAccess`) | `explicitDeny` |
| `cloudformation:ListStacks` | `explicitDeny` | `allowed` (llamada real OK: `[]`) | `explicitDeny` |
| `cloudformation:CreateStack` | `explicitDeny` | `implicitDeny` | `explicitDeny` |
| `ec2:RunInstances` | `explicitDeny` | `implicitDeny` | `explicitDeny` |
| `cloudfront:CreateDistribution`, `CreateConnectionGroup`, `CreateDistributionTenant`, `CreateOriginAccessControl`, `CreateCachePolicy` | `implicitDeny` (sin deny de SCP) | — | — |
| `acm:RequestCertificate`, `iam:CreateRole`, `route53:CreateHostedZone` | `implicitDeny` (sin deny de SCP) | — | — |

## Inventario de recursos actuales

| Servicio | Resultado (2026-12-23) |
| --- | --- |
| **S3** | 0 buckets (`s3api list-buckets` vacío). |
| **CloudFront — Distribution Tenants** | 0 (`list-distribution-tenants` vacío). |
| **CloudFront — Connection Groups** | 0 (`list-connection-groups` vacío). |
| **CloudFront — distribuciones / OAC** | Sin recursos (`list-distributions` y `list-origin-access-controls` sin entradas). |
| **CloudFront — cache policies / response headers / origin request custom** | 0. |
| **CloudFront — políticas gestionadas** | Disponibles como referencia (`Managed-CachingOptimized`, `Managed-SecurityHeadersPolicy`, etc.); el diseño crea políticas propias (`lt-html`, `lt-assets`, `lt-security-headers`). |
| **ACM (`us-east-1`)** | 0 certificados. |
| **Route 53 — hosted zones** | 0 zonas. |
| **Route 53 Domains** | Funciona (respuesta `{"Domains": []}`), evidencia de Paid account plan. |
| **CloudFormation** | `ListStacks` permitido en `us-east-2`; denegado por SCP en `us-east-1` (`p-08a81tt2`). |
| **IAM — roles/políticas locales** | 0. |

## Cuotas relevantes (valores actuales en la cuenta)

| Cuota | Código | Valor actual | Ajustable |
| --- | --- | --- | --- |
| Multi-tenant distributions por cuenta | `L-0AB8CD5F` | 500 | Sí |
| Distribution tenants por cuenta | `L-D2BD2B16` | 1.000.000 | Sí |
| Connection groups por cuenta | `L-4024A45A` | 100 | Sí |
| Distribution tenants por connection group | `L-D71D2DAC` | 1.000.000 | No |
| Connection functions por cuenta | `L-D0422299` | 100 | Sí |
| Cache policies por cuenta | `L-7D134442` | 20 | Sí |
| Response headers policies por cuenta | `L-CF0D4FC5` | 20 | Sí |
| Origin request policies por cuenta | `L-C3659C43` | 20 | Sí |
| Origin access controls por cuenta | `L-CC3E0D9B` | 100 | Sí |
| Distributions por cuenta | `L-24B04930` | 500 | Sí |
| Origins por distribution | `L-B4048FB4` | 100 | Sí |
| Cache behaviors por distribution | `L-F432D044` | 75 | Sí |
| Alternate domain names (CNAMEs) por distribution | `L-AAD4943E` | 100 | Sí |
| CloudFront Functions por cuenta | `L-84F3B695` | 100 | Sí |
| Distributions asociadas a una misma cache policy | `L-D50EE3A2` | 100 | Sí |
| Distributions asociadas a un mismo OAC | `L-7E654D79` | 100 | Sí |

El detalle completo y la estimación de costos están en [`13-costs-and-quotas.md`](13-costs-and-quotas.md).

## Conflictos y observaciones

- **Sin conflictos de nombres/recursos**: la cuenta está vacía; los nombres propuestos se validan al crear (buckets S3 con sufijo de cuenta).
- **DNS**: no hay hosted zones en Route 53. Según las decisiones de producto: `levertools.com` está en **Cloudflare** (frontend `app.levertools.com` y API `api.levertools.com`), y `levertools-sand.website` está en **Namecheap** (subdominios de funnels `*.levertools-sand.website` + validación ACM). La carga de registros es manual en cada panel; los CNAME de SaaS Manager y la validación ACM deben ser DNS-only.
- **SCP regional**: S3/CloudFormation/EC2 bloqueados fuera de `us-east-2`. El diseño respeta la separación regional (`us-east-2`) / global (`us-east-1`). No es necesario modificarla.
- **Plan de cuenta**: Paid account plan (evidencia); no se activaron Advanced features. Confirmar en AWS Settings y configurar spend limit/Budgets.
- **Seguridad de credenciales**: clave de acceso activa en `.env` sin MFA; rotar y migrar a SSO/rol (IAM Identity Center requiere Advanced features; evaluar más adelante).
- **CLI**: AWS CLI v2.44.5 instalado en perfil de usuario; Terraform aún no instalado (se instalará en Fase 3).

## Conclusión y acciones requeridas antes de Fase 3

1. Adjuntar a `levertools-agent` (o configurar un rol de ejecución en `~/.aws`) una política IAM acotada de plan/apply: S3 en `us-east-2`, CloudFront global, ACM en `us-east-1`, EC2/EBS/EIP/SG/IAM instance profile para la fase backend. **No usar `AdministratorAccess`**.
2. Confirmar el plan Paid en AWS Settings y configurar spend limit/Budgets.
3. Confirmar acceso a los paneles DNS de Cloudflare (`levertools.com`) y Namecheap (`levertools-sand.website`) para cargar los registros.
4. Aprobar el diseño ([`11-design-decisions.md`](11-design-decisions.md)) y los ADR 0006/0007 antes de instalar Terraform y ejecutar el bootstrap.
