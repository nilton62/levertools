# 15 — Análisis del plan de cuenta AWS (Free vs Paid vs Advanced)

- **Fecha**: 2026-12-23 (revalidación; análisis original 2026-12-21)
- **Cuenta**: `024902988681` · **Organización gestionada por AWS**: `o-ui1xd43tr8` (management `427056511401`)
- **Región seleccionada del proyecto**: `us-east-2` (Ohio)
- **Alcance**: verificación de solo lectura (IAM simulate, CloudFormation, S3, Organizations, Route 53 Domains, Free Tier API). No se modificó la cuenta.

## 1. Conclusión ejecutiva

1. **Las restricciones SCP siguen activas**: las acciones regionales de S3 y CloudFormation continúan denegadas explícitamente fuera de `us-east-2`. El error de CloudFormation ahora referencia la SCP `arn:aws:organizations::427056511401:policy/o-ui1xd43tr8/service_control_policy/p-08a81tt2` (antes `p-br3cl57s`).
2. El bloqueo **no proviene de `FreeTierSCP`**, cuya política publicada por AWS exime `s3:*`, `cloudformation:*`, `cloudfront:*`, `acm:*`, `route53:*`, `iam:*`, `organizations:*` y `sts:*` (solo deniega features específicas como S3 Glacier/Deep Archive, ACM exportable, Savings Plans, etc.). Proviene de la SCP administrada por AWS de **restricción regional** del nuevo AWS experience: en `us-east-1` solo permite servicios globales/particionales; las acciones regionales se permiten en la región seleccionada del proyecto (`us-east-2`) y se deniegan en el resto.
3. **La cuenta parece haber pasado a Paid account plan** (evidencia en §4): se habilitó Route 53 Domains, las acciones de servicios de pago ya no tienen deny explícito y cambió el ARN de la SCP. Aun así, la SCP de región **permanece** (Paid no la elimina).
4. **CloudFront SaaS Manager está permitido** por la documentación y por la configuración de la cuenta: CloudFront está en los servicios del Free/Paid Tier del nuevo AWS experience (sin exclusión de SaaS Manager; solo Lambda@Edge y Savings Plans están excluidos), `cloudfront:*` está exento en las SCP y las cuotas de SaaS Manager están activas. La creación efectiva no se probó por falta de permisos IAM de escritura.
5. **Recomendación**: mantener **Paid account plan** (ya activo según la evidencia), **no activar Advanced AWS features** por ahora, y usar la configuración regional:
   - **`us-east-2`** para recursos regionales (buckets S3, bucket de estado de Terraform, DynamoDB si aplica, EC2 del backend).
   - **`us-east-1`** para servicios globales (CloudFront, ACM para CloudFront, Route 53, IAM/STS).
   Esto no requiere modificar SCP. Solo queda pendiente crear permisos IAM acotados, porque `levertools-agent` sigue teniendo únicamente `ReadOnlyAccess`.

## 2. Evidencia de la verificación (2026-12-23)

- `sts get-caller-identity`: usuario `arn:aws:iam::024902988681:user/levertools-agent`.
- `iam list-attached-user-policies`: solo `ReadOnlyAccess`; sin políticas inline.
- `organizations describe-organization`: org `o-ui1xd43tr8`, management `427056511401`. Las APIs de lectura de políticas de la organización (`list-policies-for-target`, `describe-policy`) siguen devolviendo `AccessDenied` desde la cuenta de proyecto.
- Inventario: 0 buckets S3, 0 distribution tenants, 0 connection groups, 0 certificados ACM en `us-east-1`, 0 hosted zones en Route 53.
- `cloudformation list-stacks --region us-east-2`: permitido (`[]`).
- `cloudformation list-stacks --region us-east-1`: `AccessDenied` con deny explícito de la SCP `p-08a81tt2`.
- `iam simulate-principal-policy` con `aws:RequestedRegion`:

| Acción | `us-east-1` | `us-east-2` | `us-west-2` / `eu-west-1` |
| --- | --- | --- | --- |
| `s3:CreateBucket` | `explicitDeny` | `implicitDeny` (SCP no bloquea; falta allow IAM) | `explicitDeny` |
| `s3:PutObject` | `explicitDeny` | `implicitDeny` | `explicitDeny` |
| `s3:DeleteObject` | `explicitDeny` | `implicitDeny` | `explicitDeny` |
| `s3:GetObject` | `explicitDeny` | `allowed` (por `ReadOnlyAccess`) | `explicitDeny` |
| `s3:ListBucket` | `explicitDeny` | `allowed` | `explicitDeny` |
| `cloudformation:ListStacks` | `explicitDeny` | `allowed` | `explicitDeny` |
| `cloudformation:CreateStack` | `explicitDeny` | `implicitDeny` | `explicitDeny` |
| `ec2:RunInstances` | `explicitDeny` | `implicitDeny` | `explicitDeny` |
| `cloudfront:CreateDistribution` / `CreateConnectionGroup` / `CreateDistributionTenant` | `implicitDeny` (sin deny de SCP) | — | — |
| `acm:RequestCertificate`, `iam:CreateRole`, `route53:CreateHostedZone` | `implicitDeny` (sin deny de SCP) | — | — |

## 3. Qué política bloquea cada acción

- **S3** (`s3:CreateBucket`, `s3:PutObject`, `s3:GetObject`, `s3:ListBucket`, `s3:DeleteObject`): la SCP de restricción regional (`p-08a81tt2`, correspondiente a `RegionRestrictionSecurityControlPolicy` / su equivalente administrado por AWS) deniega estas acciones regionales cuando `aws:RequestedRegion` no es la región seleccionada (`us-east-2`). En `us-east-1` solo se permiten las acciones globales/particionales de S3 (`s3:ListAllMyBuckets`, `s3:GetBucketLocation`).
- **CloudFormation**: misma SCP regional. `cloudformation:ListStacks` denegado en `us-east-1` y permitido en `us-east-2`; `CreateStack` solo carece de allow IAM en `us-east-2`.
- **`FreeTierSCP`** (o `PaidTierSCP` tras el upgrade) **no bloquea** estas acciones. `CloudFront`, `ACM`, `Route 53` e `IAM` son servicios globales/particionales exentos en `us-east-1`; en la simulación aparecen como `implicitDeny`, es decir, solo falta la política IAM de identidad.
- **`ManagedAccountSecurityControlPolicy`** y **`ManagedAccountTransitionalSecurityControlPolicy`** bloquean escape de organización, billing/contacto de cuenta, notificaciones y cambios en roles IAM con path `/managed/*`; no afectan roles propios ni los servicios de esta arquitectura.

## 4. Evidencia de que la cuenta está en Paid account plan

- `aws route53domains list-domains --region us-east-1` ahora devuelve `{"Domains": []}`; antes devolvía `AccessDeniedException: Free Tier accounts are not supported for this service`.
- Acciones de servicios de pago que el `FreeTierSCP` denegaba explícitamente (`kinesis:CreateStream`, `redshift:CreateCluster`, `emr:RunJobFlow`, `docdb:CreateDBCluster`, `memorydb:CreateCluster`, `iam:CreateGroup`) ahora figuran como `implicitDeny` en `us-east-2` (sin deny explícito de SCP), consistente con `PaidTierSCP`.
- `aws freetier get-account-plan-state` responde `ResourceNotFoundException: Missing data for account`, coherente con una cuenta que ya no está en Free plan (confirmar en AWS Settings → Billing).
- Cambió el ARN de la SCP reportada por CloudFormation (`p-br3cl57s` → `p-08a81tt2`), consistente con la sustitución de políticas administradas al cambiar de plan.

No se pudo consultar el plan de forma directa (la API de Free Tier no devuelve datos para esta cuenta); la confirmación visual en AWS Settings es la fuente definitiva.

## 5. CloudFront SaaS Manager en la modalidad actual

- La lista oficial de servicios del nuevo AWS experience incluye **Amazon CloudFront** en Free Tier y Paid Plan; las únicas exclusiones son **Lambda@Edge** (no soportado) y la compra de **Savings Plans** (bloqueada por SCP).
- `cloudfront:*` está exento en `FreeTierSCP` y `PaidTierSCP`; no hay deny de SCP para `CreateDistribution`, `CreateConnectionGroup`, `CreateDistributionTenant`, `CreateOriginAccessControl`, `CreateCachePolicy`, `CreateResponseHeadersPolicy`, `CreateFunction` ni invalidaciones por tenant.
- Las cuotas de SaaS Manager están activas en la cuenta: 500 MTD, 1.000.000 de Distribution Tenants, 100 Connection Groups, 100 OAC, 20 Cache Policies, etc.
- No hay una exclusión publicada de Multi-Tenant Distribution, Connection Groups ni Distribution Tenants. **Riesgo residual**: la creación real no se verificó porque `levertools-agent` no tiene permisos de escritura; se validará en Fase 3 con un tenant de prueba. La guía de regiones del proyecto advierte que ciertas features de CloudFront que crean recursos fuera de la región seleccionada no están disponibles (p. ej. AWS WAF con CloudFront); nuestro diseño no usa WAF ni Lambda@Edge.
- Los certificados gestionados/wildcard para CloudFront deben emitirse en `us-east-1` (global); `acm:*` está permitido y el deny de ACM solo aplica a certificados exportables (`acm:AllowExport=true`), que no usamos.

## 6. ¿Qué cambia con cada opción?

| Criterio | Free account plan | Paid account plan (actual) | Advanced AWS features (requiere Paid) |
| --- | --- | --- | --- |
| Bloqueo regional SCP | Activo | **Activo** (no cambia) | Se puede editar/eliminar la SCP tras activar |
| S3 / CFN en `us-east-2` | Permitido por SCP | Permitido por SCP (solo falta IAM allow) | Permitido |
| S3 / CFN en `us-east-1` | Denegado | Denegado | Habilitable editando la SCP |
| CloudFront SaaS Manager | Permitido por docs/SCP/cuotas (creación a validar) | Igual | Igual |
| ACM CloudFront (`us-east-1`) | Permitido | Permitido | Permitido |
| Servicios de pago (Kinesis, EMR, Redshift, etc.) | Denegados | Disponibles | Disponibles |
| Servicios no soportados (IAM Identity Center, Control Tower, GuardDuty, Shield, Organizations gestionable, WAF con CloudFront, Lambda@Edge) | No disponibles | No disponibles | Disponibles |
| Multi-región / regiones opt-in | No | No | Sí |
| Modificar SCP/RCP | No | No | Sí (queda `ManagedAccountSecurityControlPolicy`) |
| Cierre de cuenta por fin de plan/créditos | Sí (6 meses o créditos; 90 días para recuperar) | No | No |
| Spend limit / tope duro | No aplica | Disponible en AWS Settings | **Se elimina** y no se puede recrear |
| Irreversible | — | Sí | Sí |

## 7. Costos y riesgos

- **Free**: $0 en cargos, pero riesgo de cierre de cuenta a los 6 meses o al agotar créditos; solo para pruebas. No recomendado para producción.
- **Paid** (actual): pay-as-you-go después de los créditos; la arquitectura documentada cuesta ≈ USD 0–2/mes en lanzamiento y ≈ USD 28–40/mes a 1M visitas/mes (ver [`13-costs-and-quotas.md`](13-costs-and-quotas.md)) más el backend en una EC2 (≈ USD 15–25/mes). Riesgos: cargos por uso, región limitada a `us-east-2`, limitaciones del nuevo AWS experience; mitigar con spend limit y AWS Budgets.
- **Advanced**: sin costo de activación, pero elimina el spend limit, habilita todos los servicios/regiones (mayor superficie de gasto accidental) y cambia el gobierno de la organización de forma irreversible. Solo justificable si se necesita IAM Identity Center/SSO, WAF/Shield/GuardDuty/Control Tower, multi-región o editar las SCP (p. ej. para usar S3 en `us-east-1`).

## 8. Recomendación técnica

1. **No activar Advanced AWS features ahora**; no es necesario para la arquitectura de funnels (S3 + CloudFront SaaS Manager) ni para el backend en una EC2 con Docker.
2. **Mantener Paid account plan** y configurar spend limits/Budgets.
3. **Recursos regionales en `us-east-2`** (S3 de funnels/assets, estado de Terraform, EC2 del backend) y **globales en `us-east-1`** (CloudFront, ACM de CloudFront, Route 53, IAM/STS).
4. **Crear un rol/política IAM acotada** para que Terraform pueda operar; ampliar `levertools-agent` o usar un rol de ejecución con permisos de S3 (`us-east-2`), CloudFront, ACM (`us-east-1`) y EC2/SG/Elastic IP para el backend. No usar `AdministratorAccess`.
5. **Validar en Fase 3** la creación de un bucket/tenant de prueba con IAM acotado para confirmar CloudFront SaaS Manager en la práctica.
6. **Revisar Advanced features** cuando se cumpla alguno de estos disparadores: necesidad de SSO/IAM Identity Center para retirar claves estáticas, WAF/Shield/GuardDuty/Control Tower, multi-región/DR o editar las SCP para sacar recursos regionales de `us-east-2`.

## 9. Fuentes oficiales

- [Choosing an AWS Free Tier plan](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html)
- [Managed policies for your organization (File/Paid tier SCPs y SCP regional)](https://docs.aws.amazon.com/accounts/latest/reference/scps-and-rcps-for-projects.html)
- [Supported AWS services for Sign up for AWS (new)](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html)
- [Upgrade your account in AWS Settings](https://docs.aws.amazon.com/accounts/latest/reference/upgrade-account.html)
- [Activate advanced AWS features](https://docs.aws.amazon.com/accounts/latest/reference/activate-advanced-features.html)
- [Remove organization policies](https://docs.aws.amazon.com/accounts/latest/reference/remove-org-policies.html)
- [AWS Regions for your projects](https://docs.aws.amazon.com/accounts/latest/reference/project-regions.html)
