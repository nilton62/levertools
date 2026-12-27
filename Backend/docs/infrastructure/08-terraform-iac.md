# Requisito 5 — Infraestructura como código (Terraform)

## Herramienta elegida

**Terraform** con AWS Provider **≥ 6.28.0**, que incorpora los recursos de CloudFront SaaS Manager (verificado en el registry el 2026-12-21):

- `aws_cloudfront_multitenant_distribution`
- `aws_cloudfront_connection_group` (+ data source)
- `aws_cloudfront_distribution_tenant`

Alternativas evaluadas:

- **CloudFormation/CDK**: no aporta ventaja para el diseño y, además, la SCP regional bloquea CloudFormation fuera de `us-east-2`; se evita.
- **AWS SDK (`@aws-sdk/client-cloudfront`)**: se usa **solo en el backend** para los recursos dinámicos (Distribution Tenants, certificados gestionados de tenant e invalidaciones), no para la infraestructura base.
- **Mezclar Terraform + CloudFormation**: rechazado; duplicaría estado y herramientas sobre los mismos recursos.

## Frontera de ownership

| Recurso | Herramienta | Motivo |
| --- | --- | --- |
| Buckets S3 (`us-east-2`), políticas, OAC, cache policies, response headers policy, CloudFront Function, Multi-Tenant Distribution, Connection Group, ACM wildcard `*.levertools-sand.website` (`us-east-1`), bucket de estado y bloqueo | **Terraform** | Infraestructura base estable y reproducible; cambios con plan/aprobación. |
| Distribution Tenants por dominio, certificados gestionados por tenant, parámetros `siteId`, invalidaciones por tenant, objetos S3 publicados | **Backend con AWS SDK** | Recursos dinámicos creados al conectar dominios y publicar funnels; no pueden depender de un `terraform apply` por usuario. |
| EC2 única del backend (instancia, volumen EBS, IP elástica, security group, instance profile `levertools-backend-role`) | **Terraform** (`modules/ec2-backend`, fase posterior) | Reproducible; el contenedor se despliega/actualiza por Docker Compose en la instancia. |
| `app.levertools.com` (Cloudflare Pages) y registros DNS en Cloudflare/Namecheap | **Fuera de Terraform** (paneles de Cloudflare/Namecheap; posible Terraform Cloudflare opcional a futuro) | No hay hosted zone en Route 53 de esta cuenta. |
| Auditoría, bootstrap inicial y validaciones manuales | **AWS CLI** | Solo lectura y operaciones de bootstrap documentadas. |

Terraform **no** declara los tenants dinámicos en su estado ni los modifica. Los tenants de prueba creados por CLI/SDK durante la validación se eliminan o documentan como excepción.

## Estructura de módulos propuesta

```text
infrastructure/
  README.md
  terraform/
    modules/
      s3/
        main.tf          # buckets funnels/assets en us-east-2, BPA, ownership, versioning, SSE, policy, lifecycle
        variables.tf
        outputs.tf
      cloudfront/
        main.tf          # OAC, cache policies, response headers policy, función, MTD, connection group
        variables.tf
        outputs.tf
        files/path-rewrite.js   # normalización de rutas + redirección apex → www
      acm/
        main.tf          # certificado wildcard *.levertools-sand.website en us-east-1 + salida de registros de validación DNS
        variables.tf
        outputs.tf
      iam/
        main.tf          # rol de instancia del backend (levertools-backend-role) + instance profile
        variables.tf
        outputs.tf
      ec2-backend/       # fase posterior (backend en AWS)
        main.tf          # EC2 us-east-2, EBS, Elastic IP, SG, Docker Compose vía user_data
        variables.tf
        outputs.tf
    bootstrap/
      main.tf            # bucket de estado en us-east-2 + bloqueo; estado local inicial
    environments/
      production/
        backend.tf       # backend S3 parcial (bucket, key, region us-east-2, encrypt, use_lockfile)
        providers.tf     # aws default us-east-2 + alias aws.us_east_1
        main.tf          # conecta módulos
        variables.tf
        outputs.tf
        terraform.tfvars.example
```

- Inicialmente **un solo entorno** (`production`); no se crean cinco arquitecturas.
- Provider AWS fijado con `~> 6.28` (o versión exacta validada); se ejecuta `terraform providers schema -json` antes de codificar para confirmar atributos de SaaS Manager (`tenant_config`, `parameter_definition`, `managed_certificate_request`, `wait_for_deployment`, `origin_access_control_id`, `http_version`, etc.).
- **Regiones por provider**:
  - `aws` por defecto en **`us-east-2`** (S3, EC2, EBS, EIP, security group, backend de estado).
  - alias `aws.us_east_1` en **`us-east-1`** para ACM de CloudFront (CloudFront es global; sus recursos usan el endpoint global; se puede usar el alias para ACM y, por claridad, para recursos CloudFront).
- La SCP regional permite acciones regionales en `us-east-2` (la región seleccionada del proyecto) y bloquea S3/EC2/CloudFormation en `us-east-1`; el layout de providers respeta esa separación.

## Backend remoto de Terraform

- Bucket de estado en **`us-east-2`**: `levertools-tfstate-024902988681-us-east-2`, versionado, SSE-S3, Block Public Access, política que deniega HTTP, `force_destroy = false`.
- Bloqueo: `use_lockfile = true` (S3 nativo, Terraform ≥ 1.10) o tabla DynamoDB `levertools-tfstate-lock` en `us-east-2` si se fija una versión anterior.
- `environments/production/backend.tf`:

```hcl
terraform {
  backend "s3" {
    bucket       = "levertools-tfstate-024902988681-us-east-2"
    key          = "levertools/production/terraform.tfstate"
    region       = "us-east-2"
    encrypt      = true
    use_lockfile = true
  }
}
```

- Sin credenciales en el backend: la autenticación usa el perfil `levertools`/SSO/rol de ejecución.

## Estado actual y prerrequisitos

- Terraform **aún no está instalado** en la máquina; se instala en Fase 3 (winget `Hashicorp.Terraform`) y se fija versión.
- El bootstrap y el apply están **bloqueados por IAM**: `levertools-agent` solo tiene `ReadOnlyAccess`. La SCP regional ya permite S3/CloudFormation/EC2 en `us-east-2` y CloudFront/ACM/IAM/STS globales en `us-east-1`; no hace falta modificar la SCP ni activar Advanced features.
- Se requiere que el propietario del proyecto adjunte a `levertools-agent` (o a un rol de ejecución configurado en `~/.aws`) una política acotada de plan/apply. Ver [`09-iam-and-credentials.md`](09-iam-and-credentials.md).

## Flujo de trabajo IaC

1. `terraform init` (backend remoto), `terraform fmt -check`, `terraform validate`.
2. `terraform plan -out=tfplan` con el perfil/rol de planificación; revisar el plan.
3. Aprobación explícita del usuario antes de `terraform apply tfplan`.
4. Nunca `apply -auto-approve` en producción; no destruir recursos sin aprobación explícita.
5. `terraform output` publica IDs, routing endpoint y ARNs para el backend y la documentación final.
6. Cambios posteriores mediante revisión/PR si existe repositorio; sin credenciales ni `terraform.tfstate` en el repo.

## Orden de módulos

1. **Bootstrap** del estado remoto (bucket + lock) en `us-east-2`; migrar estado local.
2. **S3**: buckets, OAC y políticas; validar BPA y acceso directo 403.
3. **CloudFront**: cache policies, response headers policy, función, MTD y connection group.
4. **ACM**: solicitar wildcard `*.levertools-sand.website` en `us-east-1`; cargar registros de validación en Namecheap; asociar a la MTD.
5. **IAM** (backend publisher): rol de instancia + instance profile; validar simulación de permisos.
6. **Validación de la base** con tenant(s) de prueba (sin backend aún) y objetos de prueba.
7. **EC2 backend** (`modules/ec2-backend`) en fase posterior, con Docker Compose, EBS, IP elástica y security group; el DNS `api.levertools.com` se agrega en Cloudflare (DNS-only) apuntando a la IP elástica. No se crean ALB, ECS, RDS, NAT Gateway ni ECR.

## Importación de recursos existentes

La auditoría (2026-12-21/23) encontró la cuenta vacía de buckets, tenants, connection groups, certificados y hosted zones; no se requiere importación inicial. Si en Fase 3 apareciera algún recurso creado manualmente, se evalúa `terraform import` o su eliminación con aprobación; no se duplican recursos.

## Verificación de esquema (Fase 3, antes de codificar)

- Confirmar que el provider instalado expone `aws_cloudfront_multitenant_distribution`, `aws_cloudfront_connection_group`, `aws_cloudfront_distribution_tenant`, `aws_cloudfront_origin_access_control`, `aws_cloudfront_cache_policy`, `aws_cloudfront_response_headers_policy` y `aws_cloudfront_function`.
- Confirmar atributos usados en el diseño: `origin.id`, `origin.domain_name`, `origin.origin_path`, `origin.origin_access_control_id`, `default_cache_behavior.allowed_methods`, `ordered_cache_behavior`, `tenant_config.parameter_definition`, `viewer_certificate`, `http_version`, `connection_group_id`, `parameter`, `managed_certificate_request`, `customizations`, `wait_for_deployment`.
- Si un atributo no existe en la versión disponible, documentar el gap y resolverlo sin inventar nombres.

## Riesgos de IaC

- Estado remoto bloqueado hasta contar con permisos IAM; no se puede inicializar backend remoto antes.
- Cambios futuros del provider sobre recursos SaaS Manager recién añadidos; se fija versión y se prueba en plan antes de apply.
- El certificado wildcard y el DNS de `levertools-sand.website` se validan en Namecheap; Terraform no gestiona ese DNS (no hay hosted zone en Route 53 en esta cuenta). Terraform puede crear el certificado y emitir los registros de validación como outputs para carga manual.
- Recursos de Cloudflare/Cloudflare Pages quedan fuera del alcance de Terraform AWS.
