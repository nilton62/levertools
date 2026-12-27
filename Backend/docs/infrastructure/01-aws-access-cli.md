# Acceso a AWS por CLI

## Objetivo

Configurar un acceso local reproducible, seguro y auditable a AWS mediante AWS CLI v2, sin exponer credenciales y sin usar `AdministratorAccess` en la operación habitual.

## Estado verificado (2026-12-21)

- **AWS CLI**: v2.44.5 instalado en modo usuario (`C:\Users\nilto\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe`).
- **Perfil local**: `levertools` en `~/.aws/credentials` y `~/.aws/config` con `region = us-east-1` y `output = json`.
- **Identidad verificada** con `aws sts get-caller-identity --profile levertools`:
  - Cuenta: `024902988681`.
  - Usuario IAM: `arn:aws:iam::024902988681:user/levertools-agent`.
- **Permisos actuales**: únicamente la política gestionada `ReadOnlyAccess`; sin grupos, sin políticas inline, sin MFA y una clave de acceso activa. No se encontraron políticas locales ni roles propios de LeverTools.
- **Origen de credenciales**: `Backend/.env` contiene `ACCES_KEY` (formato `AKIA…`, 20 caracteres) y `KEY_SECRET` (40 caracteres). No están referenciadas por el código de `src/`; `.env` está en `.gitignore`. El perfil se creó leyendo esos valores en memoria, sin imprimirlos ni pasarlos por argumentos de línea de comandos.

> **Seguridad**: son claves de acceso de larga duración de un usuario IAM. Sirven para arrancar la Fase 1, pero el objetivo es rotarlas y migrar a IAM Identity Center (SSO) o roles asumibles de corta duración. Nunca deben copiarse a documentos, variables de Terraform, estado remoto, logs de CI ni a este repositorio.

### Actualización 2026-12-23 (revalidación de cuenta y SCP)

- **Región seleccionada del proyecto**: `us-east-2` (Ohio), confirmada por la SCP regional y por `cloudformation list-stacks --region us-east-2` exitoso.
- **SCP regional activa**: las acciones regionales (S3, CloudFormation, EC2) se permiten en `us-east-2` y se deniegan explícitamente en `us-east-1` y demás regiones. El error de CloudFormation en `us-east-1` cita la SCP `.../service_control_policy/p-08a81tt2` (antes `p-br3cl57s`). No es el `FreeTierSCP` (ver [`15-aws-account-plan-analysis.md`](15-aws-account-plan-analysis.md)).
- **Servicios globales** (`cloudfront:*`, `acm:*`, `route53:*`, `iam:*`, `sts:*`) están exentos en `us-east-1`; en la simulación solo figuran como `implicitDeny` por falta de política IAM de identidad.
- **Plan**: hay evidencia de Paid account plan (Route 53 Domains habilitado, servicios de pago sin deny explícito, `freetier get-account-plan-state` sin datos); confirmar en AWS Settings. No se activaron Advanced AWS features.
- **Inventario**: sigue vacío (0 buckets, 0 tenants, 0 connection groups, 0 certificados ACM en `us-east-1`, 0 hosted zones).
- **IAM**: `levertools-agent` sigue solo con `ReadOnlyAccess`; es el bloqueo real para Fase 3.

## Instalación y verificación

```powershell
winget install --id Amazon.AWSCLI -e
aws --version
aws configure list --profile levertools
aws sts get-caller-identity --profile levertools
```

Usar siempre el perfil explícito (`--profile levertools`) o `AWS_PROFILE=levertools` por sesión; no sobrescribir el perfil `default` global.

## Mapa de variables de `.env` a AWS CLI

| Variable en `Backend/.env` | Uso |
| --- | --- |
| `ACCES_KEY` | `aws_access_key_id` del perfil `levertools`. |
| `KEY_SECRET` | `aws_secret_access_key` del perfil `levertools`. |
| `AWS_REGION` | **No existe actualmente**. El perfil tiene `region = us-east-1` en `~/.aws/config`; para operar recursos regionales debe usarse `us-east-2` (región seleccionada del proyecto) y `us-east-1` solo para servicios globales (CloudFront, ACM de CloudFront, IAM/STS). Se recomienda cambiar el default del perfil a `us-east-2` y pasar `--region us-east-1` cuando aplique. |

No hay `AWS_SESSION_TOKEN` (no son credenciales temporales). Si en el futuro se usan roles asumidos/SSO, el perfil tendrá `sso_*` o `role_arn` + `source_profile` y no guardará secretos estáticos.

## Restricción de permisos de archivos

Los archivos `~/.aws/credentials` y `~/.aws/config` quedaron con herencia deshabilitada y permiso exclusivo del usuario actual (`icacls`). No versionar `~/.aws` en ningún repositorio.

## Regiones

- **Regionales (`us-east-2`)**: buckets S3 de funnels/assets, bucket y bloqueo del estado de Terraform, EC2/EBS/Elastic IP del backend. La SCP regional permite estas acciones en `us-east-2`.
- **Globales (`us-east-1` cuando el servicio lo exige)**: CloudFront (MTD, connection group, cache policies, OAC, función), ACM para CloudFront (wildcard `*.levertools-sand.website` y certificados gestionados de tenants), IAM/STS. Route 53 no se usa inicialmente (DNS en Cloudflare/Namecheap).
- **Futuras Multi-Tenant Distributions**: pueden vivir en la misma cuenta/región global; el ID de cada MTD se configura en el backend para no acoplar la aplicación a una sola distribución.

## Backend remoto de Terraform (propuesto)

- Bucket de estado en **`us-east-2`**: `levertools-tfstate-024902988681-us-east-2` (se crea en el bootstrap; ver [`08-terraform-iac.md`](08-terraform-iac.md)).
- Key: `levertools/production/terraform.tfstate`; `region = "us-east-2"`.
- Cifrado del lado del servidor activado y bloqueo de acceso público.
- Bloqueo de estado: `use_lockfile = true` con Terraform ≥ 1.10 (S3 nativo) o tabla DynamoDB `levertools-tfstate-lock` en `us-east-2` si se fija una versión anterior.
- Nunca se pasan credenciales al backend remoto; la autenticación es la del perfil/rol de ejecución.

## Bloqueo actual para la Fase 3

- La **SCP de restricción regional** (`p-08a81tt2`, política administrada por AWS del nuevo AWS experience) sigue activa: deniega S3/CloudFormation/EC2 en `us-east-1` y demás regiones fuera de `us-east-2`. En `us-east-2` ya no hay deny de SCP para S3/CloudFormation/EC2; el diseño usa esa región para lo regional.
- El bloqueo real es **IAM**: `levertools-agent` solo tiene `ReadOnlyAccess`. Antes de crear recursos:
  1. El propietario del proyecto (consola/AWS Settings) debe adjuntar a `levertools-agent` una política acotada de plan/apply, o configurar un rol de ejecución en `~/.aws` (ver [`09-iam-and-credentials.md`](09-iam-and-credentials.md)).
  2. Se debe crear el rol de instancia `levertools-backend-role` para la EC2 del backend (puede gestionarlo Terraform con la política acotada o crearlo el propietario desde la consola).
  3. No se usará `AdministratorAccess`; las políticas se limitan por acción y recurso.
  4. No es necesario modificar la SCP ni activar Advanced AWS features para esta arquitectura.

## Comandos de auditoría de solo lectura

```powershell
$env:AWS_PROFILE = "levertools"
aws sts get-caller-identity
aws iam get-user --user-name levertools-agent
aws iam list-attached-user-policies --user-name levertools-agent
aws s3api list-buckets
aws cloudfront list-distribution-tenants
aws cloudfront list-connection-groups
aws acm list-certificates --region us-east-1
aws route53 list-hosted-zones
aws service-quotas list-service-quotas --service-code cloudfront --region us-east-1
```

Ninguno de estos comandos crea, modifica ni elimina recursos.

## Criterios de aceptación

- [x] `aws --version` responde.
- [x] `aws sts get-caller-identity --profile levertools` devuelve la cuenta y el usuario esperados.
- [x] Las credenciales no aparecen en el repositorio ni en la documentación.
- [ ] Migración a SSO/rol de corta duración y rotación de claves (pendiente, recomendado antes de producción).
- [ ] Permisos de escritura acotados aprobados para Fase 3.
