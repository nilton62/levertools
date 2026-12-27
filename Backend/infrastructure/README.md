# Infraestructura LeverTools (Terraform)

Implementación de la Fase 3A del diseño documentado en `../docs/infrastructure/`.

## Estructura

```text
infrastructure/
  terraform/
    bootstrap/                 # bucket de estado remoto (se aplica una vez; estado local -> se migra al backend)
    modules/
      s3/                      # buckets funnels/assets en us-east-2 (BPA, versionado, SSE, lifecycle)
      acm/                     # certificado wildcard *.levertools-sand.website en us-east-1 (validación DNS en Namecheap)
      cloudfront/              # OAC, cache policies, response headers policy, Function, MTD y Connection Group
    environments/
      production/              # composición de módulos + bucket policies OAC + outputs
  .gitignore
```

## Convenciones

- Región de recursos regionales: `us-east-2`. Servicios globales (CloudFront, ACM de CloudFront): `us-east-1`.
- Perfil local: `levertools` (`AWS_PROFILE=levertools`).
- Estado remoto: `s3://levertools-tfstate-024902988681-us-east-2/levertools/production/terraform.tfstate` con `use_lockfile = true`.
- Los Distribution Tenants no se declaran en Terraform: son dinámicos y los gestiona el backend con AWS SDK (ver `../docs/infrastructure/08-terraform-iac.md`).
- La validación del certificado ACM y los CNAME de tenants se cargan en Namecheap (DNS-only); Terraform emite los registros de validación como output.

## Orden de ejecución

```powershell
$env:AWS_PROFILE = "levertools"

# 1) Bootstrap del estado remoto (desde infrastructure/terraform/bootstrap)
terraform init
terraform apply -var-file=terraform.tfvars

# 2) Migrar el estado del bootstrap al backend S3 (una vez creado el bucket, ver bootstrap/backend.tf.example)
# 3) Producción (desde infrastructure/terraform/environments/production)
terraform init
terraform apply -target=module.acm -var-file=terraform.tfvars   # primera fase: solicitar certificado
terraform output certificate_validation_records                  # cargar CNAME en Namecheap
# esperar a que ACM emita el certificado (ISSUED)
terraform apply -var-file=terraform.tfvars
```

Ver `../docs/infrastructure/12-validation-and-runbooks.md` para la matriz de validación.
