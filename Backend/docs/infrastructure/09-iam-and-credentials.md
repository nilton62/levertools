# Requisito 6 — IAM y credenciales

## Estado actual (auditoría 2026-12-21/23)

- Cuenta AWS `024902988681`, organización gestionada por AWS `o-ui1xd43tr8` (management `427056511401`), región seleccionada del proyecto `us-east-2`.
- Usuario IAM `levertools-agent` con la política gestionada **`ReadOnlyAccess`** y sin MFA; una clave de acceso activa en `Backend/.env` (`ACCES_KEY`, `KEY_SECRET`), fuera de control de versiones (`.env` en `.gitignore`).
- Sin grupos, sin políticas inline, sin políticas locales ni roles propios de LeverTools.
- SCP: restricción regional administrada por AWS (`p-08a81tt2`, antes `p-br3cl57s`). En `us-east-1` solo se permiten servicios globales/particionales; las acciones regionales (S3, CloudFormation, EC2) solo se permiten en `us-east-2`. `levertools-agent` no puede crear recursos hasta recibir permisos IAM de escritura.
- La cuenta parece estar en **Paid account plan** (ver [`15-aws-account-plan-analysis.md`](15-aws-account-plan-analysis.md)); no se activaron Advanced AWS features.
- La SCP bloquea cambios sobre roles IAM con path `/managed/*` y APIs de billing/cuenta; los roles propios (path por defecto) no están bloqueados.

## Principios

1. Sin `AdministratorAccess` en la operación habitual.
2. Separar lectura/auditoría, planificación, aplicación y runtime de publicación.
3. En producción, el backend usa el **instance profile de la EC2** (rol IAM `levertools-backend-role`); nunca claves estáticas en variables de entorno del contenedor, código, frontend, HTML publicado ni Terraform.
4. Las claves estáticas actuales de `levertools-agent` son solo de arranque y deben rotarse/eliminarse al migrar a SSO/roles con MFA (IAM Identity Center requiere Advanced AWS features; evaluar más adelante).
5. Los secretos nunca se imprimen en logs, ni se pegan en el chat, ni se guardan en `docs/`, `terraform.tfvars`, estado remoto o artefactos de build.

## Identidades y permisos

| Identidad | Uso | Permisos |
| --- | --- | --- |
| Perfil local `levertools` (IAM `levertools-agent`) | Desarrollo/auditoría actual | Solo `ReadOnlyAccess`; se le adjunta una política acotada de **plan/apply** para Fase 3 (o se asume un rol de ejecución). |
| `levertools-terraform-plan` (rol/SSO futuro) | `terraform plan` | Lectura de recursos + lectura del estado en el bucket de tfstate; sin escritura. |
| `levertools-terraform-apply` (o política acotada en `levertools-agent` para Fase 3) | `terraform apply` de la base | Acciones acotadas de S3 (`us-east-2`), CloudFront, ACM (`us-east-1`), EC2/EBS/EIP/SG/instance profile y acceso al backend de estado. |
| **`levertools-backend-role`** (instance profile de la EC2) | Runtime del backend en la EC2 | S3 `PutObject`/`DeleteObject`/`GetObject`/`ListBucket` limitado a `sites/*` de los dos buckets en `us-east-2`; CloudFront acciones de Distribution Tenant, certificados gestionados e invalidación por tenant. Sin IAM, sin administración de buckets, sin ACM directo. |
| `levertools-readonly` (SSO futuro) | Auditoría | Lectura de recursos; opcional. |

> El backend ya no usa un usuario IAM con claves ni un ECS task role: la **EC2 única** usa un instance profile (`levertools-backend-role`) y Docker Compose. Si en el futuro se migra a ECS Fargate, el equivalente será el task role con la misma política.

#> La política JSON concreta y validada para adjuntar a `levertools-agent` está en [`16-iam-levertools-agent-policy.md`](16-iam-levertools-agent-policy.md).

## Permisos mínimos orientativos de la política de Terraform (Fase 3)

Los nombres exactos se ajustan al plan real; las acciones se limitan por recurso siempre que el servicio lo permita. Algunas acciones `Create*` de CloudFront/S3 requieren recurso `*` por diseño de AWS; se documenta y se acota con condiciones cuando exista soporte.

| Servicio | Acciones / alcance |
| --- | --- |
| S3 (`us-east-2`) | `CreateBucket`, `DeleteBucket`, `GetBucket*`, `PutBucketPolicy`, `PutBucketVersioning`, `PutBucketEncryption`, `PutBucketPublicAccessBlock`, `PutBucketOwnershipControls`, `PutBucketLifecycleConfiguration`, `PutBucketTagging`, `GetObject`, `PutObject`, `DeleteObject`, `ListBucket`, `ListAllMyBuckets` (estado y buckets en `us-east-2`). |
| CloudFront (global) | `CreateDistribution`, `UpdateDistribution`, `DeleteDistribution`, `GetDistribution*`, `ListDistributions`; `CreateConnectionGroup`, `UpdateConnectionGroup`, `DeleteConnectionGroup`, `GetConnectionGroup`, `ListConnectionGroups`; `CreateOriginAccessControl`, `UpdateOriginAccessControl`, `DeleteOriginAccessControl`, `GetOriginAccessControl`, `ListOriginAccessControls`; `CreateCachePolicy`, `UpdateCachePolicy`, `DeleteCachePolicy`, `GetCachePolicy`, `ListCachePolicies`; `CreateResponseHeadersPolicy`, `UpdateResponseHeadersPolicy`, `DeleteResponseHeadersPolicy`, `GetResponseHeadersPolicy`, `ListResponseHeadersPolicies`; `CreateFunction`, `UpdateFunction`, `PublishFunction`, `DeleteFunction`, `GetFunction`, `DescribeFunction`, `ListFunctions`; `TagResource`, `UntagResource`, `ListTagsForResource`. |
| ACM (`us-east-1`) | `RequestCertificate`, `DescribeCertificate`, `ListCertificates`, `GetCertificate`, `DeleteCertificate`, `AddTagsToCertificate`, `ListTagsForCertificate`. |
| EC2 / red (fase backend, `us-east-2`) | `RunInstances`, `TerminateInstances`, `Describe*`, `CreateVolume`, `AttachVolume`, `DeleteVolume`, `AllocateAddress`, `ReleaseAddress`, `AssociateAddress`, `DisassociateAddress`, `CreateSecurityGroup`, `AuthorizeSecurityGroupIngress`, `RevokeSecurityGroupIngress`, `DeleteSecurityGroup`, `CreateTags`. |
| IAM (instance profile del backend) | `CreateRole`, `GetRole`, `DeleteRole`, `CreateInstanceProfile`, `DeleteInstanceProfile`, `GetInstanceProfile`, `AddRoleToInstanceProfile`, `RemoveRoleFromInstanceProfile`, `PutRolePolicy`, `GetRolePolicy`, `DeleteRolePolicy`, `PassRole` limitado a `levertools-backend-role`, `TagRole`. |
| STS | `GetCallerIdentity`. |
| Route 53 | **No necesario inicialmente** (DNS en Cloudflare/Namecheap); incluir solo si se decide gestionar hosted zones en Route 53. |

No incluir: `iam:*` amplio, `s3:*` sobre todos los buckets, `cloudfront:*` sin lista de acciones, permisos de billing, ni acceso a roles `/managed/*`.

### Permisos mínimos de `levertools-backend-role`

- **S3**:
  - `s3:PutObject`, `s3:DeleteObject`, `s3:GetObject` sobre `arn:aws:s3:::levertools-prod-funnels-024902988681/sites/*` y `arn:aws:s3:::levertools-prod-assets-024902988681/sites/*`.
  - `s3:ListBucket` con condición `s3:prefix` limitada a `sites/*` solo si es imprescindible.
- **CloudFront**:
  - `cloudfront:CreateDistributionTenant`, `GetDistributionTenant`, `UpdateDistributionTenant`, `DeleteDistributionTenant`, `ListDistributionTenants`.
  - `cloudfront:GetConnectionGroup`, `ListConnectionGroups` (lectura del routing endpoint).
  - `cloudfront:CreateInvalidationForDistributionTenant`, `GetInvalidationForDistributionTenant`/`ListInvalidationsForDistributionTenant`.
  - `cloudfront:UpdateDomainAssociation` si se aprueba mover dominios.
  - Certificados gestionados de tenant: se solicitan mediante `CreateDistributionTenant`/`UpdateDistributionTenant` con `ManagedCertificateRequest`; no requieren `acm:*` directo.
- **Sin** permisos sobre S3 bucket policies, IAM, ACM directo, EC2 API ni MTD/connection group.

## Credenciales y secretos en la EC2 del backend

- En la instancia se usa el **instance profile**; no se colocan `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` en el contenedor.
- Secretos de la aplicación (`SESSION_SECRET`, `CSRF_SECRET`, `BUILDER_IA_DEEPSEEK`, `ENCRYPTION_KEY_B64`, contraseña de PostgreSQL) en un archivo de entorno en el host con permisos `600`/propietario restringido o Docker secrets; nunca en la imagen, el repositorio ni `docker inspect` visible.
- `ENCRYPTION_KEY_B64` debe conservarse si existen credenciales de Adcombo cifradas en PostgreSQL; cambiarlo invalida el descifrado.
- Claves de acceso de `levertools-agent` (`.env` local): usar solo para operar/auditar; rotar y migrar a roles/SSO cuando se pueda. No incluirlas en el servidor ni en Terraform.
- La EC2 usará TLS propio con Caddy/Let's Encrypt para `api.levertools.com`; no se requieren certificados ACM para la API en esta etapa.

## Rotación y migración a SSO/roles

1. Crear la política acotada de plan/apply y adjuntarla a `levertools-agent` o configurar un rol asumible con MFA; no usar `AdministratorAccess`.
2. Opcional futuro: activar Advanced AWS features para usar IAM Identity Center/SSO y eliminar claves de larga duración (implica perder spend limits; evaluar en [`15-aws-account-plan-analysis.md`](15-aws-account-plan-analysis.md)).
3. Habilitar MFA para identidades humanas y revisar `GetAccountSummary` (actualmente `MFADevices: 0`).
4. Rotar cualquier clave que haya salido del entorno seguro; no guardar claves estáticas en `.env.docker` de producción.

## Variables de entorno previstas para el backend

No son secretas salvo las marcadas:

| Variable | Uso |
| --- | --- |
| `AWS_REGION` | `us-east-2` para S3 (CloudFront es global). |
| `S3_FUNNELS_BUCKET`, `S3_ASSETS_BUCKET` | Buckets de publicación en `us-east-2`. |
| `CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID`, `CLOUDFRONT_CONNECTION_GROUP_ID`, `CLOUDFRONT_ROUTING_ENDPOINT` | IDs/endpoint de la base CloudFront; salen de `terraform output`. |
| `CLOUDFRONT_PLATFORM_DOMAIN` | `levertools-sand.website`. |
| `CORS_ORIGINS`, `PUBLIC_APP_URL` | `https://app.levertools.com` / frontend en Cloudflare. |
| `TRUST_PROXY` | `1` (numérico) detrás de Caddy; Caddy resuelve la IP real tras Cloudflare con `trusted_proxies` + `CF-Connecting-IP`. |
| `DATABASE_URL` / credenciales DB | Secreto en el host. |

## Bloqueo antes de Fase 3

- `levertools-agent` tiene solo `ReadOnlyAccess`; sin política de escritura acotada no se puede ejecutar Terraform ni crear recursos.
- La SCP regional no impide la arquitectura si los recursos regionales se crean en `us-east-2` y los globales en `us-east-1`; **no es necesario modificar la SCP**.
- El propietario del proyecto debe crear/adjuntar la política acotada (o un rol de ejecución configurado localmente) y confirmar el plan Paid; no se pide pegar credenciales en el chat.

## Actualización 2026-12-23 — estado y variables del publicador

- `levertools-agent` tiene adjuntas `AmazonS3FullAccess`, `CloudFrontFullAccess`, `AWSCertificateManagerFullAccess` y `ReadOnlyAccess`; no tiene permisos IAM/EC2 de escritura (fase 3B pendiente) y no se usa `AdministratorAccess`.
- Variables del backend para publicación (ver `src/config.ts` y `.env.docker.example`): `PUBLISH_DRIVER`, `PUBLIC_API_URL`, `AWS_REGION`, `S3_FUNNELS_BUCKET`, `S3_ASSETS_BUCKET`, `CLOUDFRONT_MULTI_TENANT_DISTRIBUTION_ID`, `CLOUDFRONT_CONNECTION_GROUP_ID`, `CLOUDFRONT_ROUTING_ENDPOINT`, `CLOUDFRONT_PLATFORM_DOMAIN`.
- En localDocker de desarrollo se aceptan las claves de arranque existentes (`AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` o `ACCES_KEY`/`KEY_SECRET` en `.env`/`.env.docker`, fuera de git). En la EC2 de producción se usará el instance profile `levertools-backend-role` sin claves estáticas.
- El publicador usa S3 sobre `sites/*` de ambos buckets y acciones de CloudFront para Distribution Tenants e invalidaciones; los certificados de dominios personalizados son gestionados por CloudFront, por lo que el backend no necesita `acm:*` directo.

## Actualización 2026-12-25 — verificación real de permisos y despliegue single EC2

- Verificado con AWS CLI el 2026-12-25: `levertools-agent` (cuenta `024902988681`) tiene adjuntas `ReadOnlyAccess`, `AmazonS3FullAccess`, `CloudFrontFullAccess`, `AWSCertificateManagerFullAccess` y **`AmazonEC2FullAccess`**. No tiene políticas inline ni grupos.
- `--dry-run` / simulación en `us-east-2`: `RunInstances`, `CreateSecurityGroup`, `CreateKeyPair`, `AllocateAddress`, `CreateVolume` y `CreateTags` permitidos; S3/CloudFront/ACM permitidos.
- Pendiente para crear el instance profile: `iam:CreateRole`, `iam:CreateInstanceProfile`, `iam:AddRoleToInstanceProfile`, `iam:PutRolePolicy` y `iam:PassRole` (bloque `BackendInstanceRole` + `PassBackendRoleToEC2` de esta política). `ssm:SendCommand`/`StartSession` tampoco están concedidos.
- El rol `levertools-backend-role` y su instance profile aún no existen. No hay instancias EC2, EIPs, key pairs ni volúmenes creados en `us-east-2`. El perfil CLI local tiene región por defecto `us-east-1`; usar `--region us-east-2` (Terraform ya está fijado a `us-east-2`).
- El despliegue objetivo (2 contenedores Docker `api` + `postgres`, Caddy en host; frontend fuera de alcance/manual) está en [`../requirements/12-ec2-single-instance-deployment.md`](../requirements/12-ec2-single-instance-deployment.md). No usar claves AWS estáticas en la EC2.

## Actualización 2026-12-27 — backend + PostgreSQL desplegados en EC2

- El propietario adjuntó **`IAMFullAccess`** a `levertools-agent`. Políticas adjuntas: `ReadOnlyAccess`, `AmazonS3FullAccess`, `CloudFrontFullAccess`, `AWSCertificateManagerFullAccess`, `AmazonEC2FullAccess`, `IAMFullAccess` (sin inline ni grupos). Simulación IAM: todas las acciones de rol/instance profile/`PassRole` y EC2 en `us-east-2` → `allowed`.
- `IAMFullAccess` excede el mínimo necesario: se recomienda sustituirla por la política acotada de [`16-iam-levertools-agent-policy.md`](16-iam-levertools-agent-policy.md) (bloques `BackendInstanceRole` + `PassBackendRoleToEC2`) cuando el despliegue esté estabilizado.
- `ssm:StartSession`/`ssm:SendCommand` siguen denegados; no bloquean porque el acceso es por SSH (`admin_cidr`, key `levertools-prod-backend`).
- Desplegado con Terraform el 2026-12-27 (9 recursos): EC2 `i-081c6c9bb1271be78` (`t3.medium`, IP `3.136.206.242`), EIP, EBS datos `vol-0703fa0949cbc0744`, SG `sg-01f1f82690fd839a9`, rol/instance profile `levertools-backend-role`. La EC2 asume el rol (verificado con `aws sts get-caller-identity`) sin claves estáticas; `api` + `postgres` healthy y migraciones aplicadas. El frontend no forma parte de este despliegue.
