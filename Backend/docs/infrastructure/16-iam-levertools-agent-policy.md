# 16 — Política IAM mínima para `levertools-agent` (implementación AWS)

- **Fecha**: 2026-12-23
- **Identidad**: `arn:aws:iam::024902988681:user/levertools-agent`
- **Política base ya adjunta**: `ReadOnlyAccess` (se mantiene; cubre todas las lecturas/refresh de Terraform: `Get*`, `List*`, `Describe*`, `s3:ListAllMyBuckets`, `s3:GetBucketLocation`, etc.)
- **Política nueva propuesta**: `LevertoolsTerraformImplementation` (inline o gestionada), solo acciones de escritura/mutación y acceso al estado remoto.
- **Validación**: `aws accessanalyzer validate-policy --policy-type IDENTITY_POLICY` → `findings: []` (sin errores ni advertencias) el 2026-12-23.
- **Estado 2026-12-27**: el propietario adjuntó `IAMFullAccess` en lugar de esta política inline; con ella se aplicó el módulo `ec2-backend` (rol/instance profile `levertools-backend-role`). Los bloques S3/CloudFront/ACM/EC2 de esta política son redundantes con las full-access ya adjuntas; el bloque IAM (`BackendInstanceRole` + `PassBackendRoleToEC2`) es el que sigue recomendándose como reemplazo acotado de `IAMFullAccess`.

## Qué permite exactamente

| Bloque (Sid) | Recursos | Región | Para qué |
| --- | --- | --- | --- |
| `TerraformStateBucketWrite` | `arn:aws:s3:::levertools-tfstate-024902988681-us-east-2` | `us-east-2` | Crear/configurar el bucket de estado remoto de Terraform (versionado, política, BPA, cifrado, ownership, lifecycle, tags). |
| `TerraformStateObjectWrite` | `arn:aws:s3:::levertools-tfstate-024902988681-us-east-2/*` | `us-east-2` | Leer/escribir el `terraform.tfstate` y el lockfile S3 (la lectura ya la cubre `ReadOnlyAccess`). |
| `ContentBucketsWrite` | `levertools-prod-funnels-024902988681`, `levertools-prod-assets-024902988681` | `us-east-2` | Crear/configurar los buckets de funnels y assets. |
| `ContentObjectsValidationWrite` | `.../sites/*` de ambos buckets | `us-east-2` | Subir/borrar objetos de prueba en la validación Fase 4 (el backend en producción usará `levertools-backend-role`). |
| `CloudFrontBaseProvisioning` | `*` (CloudFront no permite acotar la mayoría de `Create*` por recurso) | global | Crear/actualizar/eliminar OAC, cache policies, response headers policy, función, MTD, connection group; tags. |
| `CloudFrontTenantValidation` | `*` | global | Crear/actualizar/eliminar Distribution Tenants de prueba, `UpdateDomainAssociation` e invalidaciones por tenant para validar el flujo antes de conectar el backend. |
| `ACMCertificateRequest` | `*` | `us-east-1` | Solicitar el certificado wildcard `*.levertools-sand.website`. |
| `ACMCertificateManage` | `arn:aws:acm:us-east-1:024902988681:certificate/*` | `us-east-1` | Tags y eliminación del certificado (rollback). |
| `BackendInstanceRole` | `role/levertools-backend-role` y `instance-profile/levertools-backend-role` | global | Crear el rol de instancia de la EC2 del backend y su instance profile (el nombre debe coincidir con el diseño). |
| `PassBackendRoleToEC2` | `role/levertools-backend-role` | global | Permitir que EC2 use el rol (condición `iam:PassedToService=ec2.amazonaws.com`). |
| `BackendEC2Write` | `*` (EC2 requiere `*` para `RunInstances` con varios tipos de recurso) | `us-east-2` | Fase backend: crear/terminar EC2, EBS, snapshots, security group, IP elástica, key pair e instance profile association. |

## Qué NO incluye

- No incluye `AdministratorAccess` ni `iam:*`/`s3:*`/`cloudfront:*`/`ec2:*` completos: solo la lista explícita de acciones anteriores.
- No incluye Route 53 (`levertools.com` en Cloudflare y `levertools-sand.website` en Namecheap; sin hosted zones).
- No incluye CloudFormation, ECS, RDS, ECR, NAT Gateway, ALB, DynamoDB (no se usan en la arquitectura; bloqueo de estado con S3 lockfile).
- No incluye ACM de `api.levertools.com` (TLS Let's Encrypt en Caddy sobre la EC2) ni WAF.
- No otorga permisos de billing ni de Organizations/SCP; la SCP regional no se toca.

## Notas de mínimo privilegio y operación

- Las lecturas se apoyan en la política ya adjunta `ReadOnlyAccess`; **no quitarla** mientras se use este esquema. Si en el futuro se retira `ReadOnlyAccess`, habría que agregar las lecturas necesarias al policy de Terraform.
- Las condiciones `aws:RequestedRegion` limitan S3 a `us-east-2` y ACM a `us-east-1`; IAM y CloudFront son globales.
- Las acciones `Delete*`/`Terminate*` están incluidas para que Terraform pueda limpiar recursos en rollback/destroy; **solo se ejecutarán con aprobación explícita**. Si se prefiere, pueden retirarse del policy y hacer las bajas manualmente con un policy temporal.
- `CloudFrontTenantValidation` se usa solo para crear/eliminar tenants de prueba en la validación; el backend en producción usará `levertools-backend-role` (que solo tendrá las acciones de tenants/invalidación y S3 `sites/*`). Se puede retirar del usuario cuando termine la validación.
- `BackendEC2Write` e `iam:PassRole` se usan recién en la fase de backend EC2; si se prefiere, se pueden omitir ahora y agregar al llegar a esa fase. El resto del policy alcanza para implementar y validar la base S3 + CloudFront + ACM + rol de instancia.
- Si cambian los nombres de buckets (`levertools-prod-funnels-024902988681`, `levertools-prod-assets-024902988681`, `levertools-tfstate-024902988681-us-east-2`) o del rol (`levertools-backend-role`), actualizar los ARN del policy.

## Política JSON (copiar en IAM → Users → `levertools-agent` → Add permissions → Create inline policy → JSON)

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "TerraformStateBucketWrite",
      "Effect": "Allow",
      "Action": [
        "s3:CreateBucket",
        "s3:DeleteBucket",
        "s3:PutBucketVersioning",
        "s3:PutBucketPolicy",
        "s3:DeleteBucketPolicy",
        "s3:PutBucketPublicAccessBlock",
        "s3:PutBucketOwnershipControls",
        "s3:PutEncryptionConfiguration",
        "s3:PutLifecycleConfiguration",
        "s3:PutBucketTagging"
      ],
      "Resource": "arn:aws:s3:::levertools-tfstate-024902988681-us-east-2",
      "Condition": {
        "StringEquals": {
          "aws:RequestedRegion": "us-east-2"
        }
      }
    },
    {
      "Sid": "TerraformStateObjectWrite",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::levertools-tfstate-024902988681-us-east-2/*",
      "Condition": {
        "StringEquals": {
          "aws:RequestedRegion": "us-east-2"
        }
      }
    },
    {
      "Sid": "ContentBucketsWrite",
      "Effect": "Allow",
      "Action": [
        "s3:CreateBucket",
        "s3:DeleteBucket",
        "s3:PutBucketVersioning",
        "s3:PutBucketPolicy",
        "s3:DeleteBucketPolicy",
        "s3:PutBucketPublicAccessBlock",
        "s3:PutBucketOwnershipControls",
        "s3:PutEncryptionConfiguration",
        "s3:PutLifecycleConfiguration",
        "s3:PutBucketTagging"
      ],
      "Resource": [
        "arn:aws:s3:::levertools-prod-funnels-024902988681",
        "arn:aws:s3:::levertools-prod-assets-024902988681"
      ],
      "Condition": {
        "StringEquals": {
          "aws:RequestedRegion": "us-east-2"
        }
      }
    },
    {
      "Sid": "ContentObjectsValidationWrite",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:DeleteObject"
      ],
      "Resource": [
        "arn:aws:s3:::levertools-prod-funnels-024902988681/sites/*",
        "arn:aws:s3:::levertools-prod-assets-024902988681/sites/*"
      ],
      "Condition": {
        "StringEquals": {
          "aws:RequestedRegion": "us-east-2"
        }
      }
    },
    {
      "Sid": "CloudFrontBaseProvisioning",
      "Effect": "Allow",
      "Action": [
        "cloudfront:CreateOriginAccessControl",
        "cloudfront:UpdateOriginAccessControl",
        "cloudfront:DeleteOriginAccessControl",
        "cloudfront:CreateCachePolicy",
        "cloudfront:UpdateCachePolicy",
        "cloudfront:DeleteCachePolicy",
        "cloudfront:CreateResponseHeadersPolicy",
        "cloudfront:UpdateResponseHeadersPolicy",
        "cloudfront:DeleteResponseHeadersPolicy",
        "cloudfront:CreateFunction",
        "cloudfront:UpdateFunction",
        "cloudfront:PublishFunction",
        "cloudfront:DeleteFunction",
        "cloudfront:CreateDistribution",
        "cloudfront:UpdateDistribution",
        "cloudfront:DeleteDistribution",
        "cloudfront:CreateConnectionGroup",
        "cloudfront:UpdateConnectionGroup",
        "cloudfront:DeleteConnectionGroup",
        "cloudfront:TagResource",
        "cloudfront:UntagResource"
      ],
      "Resource": "*"
    },
    {
      "Sid": "CloudFrontTenantValidation",
      "Effect": "Allow",
      "Action": [
        "cloudfront:CreateDistributionTenant",
        "cloudfront:UpdateDistributionTenant",
        "cloudfront:DeleteDistributionTenant",
        "cloudfront:UpdateDomainAssociation",
        "cloudfront:CreateInvalidationForDistributionTenant"
      ],
      "Resource": "*"
    },
    {
      "Sid": "ACMCertificateRequest",
      "Effect": "Allow",
      "Action": "acm:RequestCertificate",
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "aws:RequestedRegion": "us-east-1"
        }
      }
    },
    {
      "Sid": "ACMCertificateManage",
      "Effect": "Allow",
      "Action": [
        "acm:AddTagsToCertificate",
        "acm:RemoveTagsFromCertificate",
        "acm:DeleteCertificate"
      ],
      "Resource": "arn:aws:acm:us-east-1:024902988681:certificate/*"
    },
    {
      "Sid": "BackendInstanceRole",
      "Effect": "Allow",
      "Action": [
        "iam:CreateRole",
        "iam:DeleteRole",
        "iam:UpdateAssumeRolePolicy",
        "iam:PutRolePolicy",
        "iam:DeleteRolePolicy",
        "iam:TagRole",
        "iam:UntagRole",
        "iam:CreateInstanceProfile",
        "iam:DeleteInstanceProfile",
        "iam:AddRoleToInstanceProfile",
        "iam:RemoveRoleFromInstanceProfile",
        "iam:TagInstanceProfile",
        "iam:UntagInstanceProfile"
      ],
      "Resource": [
        "arn:aws:iam::024902988681:role/levertools-backend-role",
        "arn:aws:iam::024902988681:instance-profile/levertools-backend-role"
      ]
    },
    {
      "Sid": "PassBackendRoleToEC2",
      "Effect": "Allow",
      "Action": "iam:PassRole",
      "Resource": "arn:aws:iam::024902988681:role/levertools-backend-role",
      "Condition": {
        "StringEquals": {
          "iam:PassedToService": "ec2.amazonaws.com"
        }
      }
    },
    {
      "Sid": "BackendEC2Write",
      "Effect": "Allow",
      "Action": [
        "ec2:RunInstances",
        "ec2:TerminateInstances",
        "ec2:StopInstances",
        "ec2:StartInstances",
        "ec2:ModifyInstanceAttribute",
        "ec2:ModifyInstanceMetadataOptions",
        "ec2:CreateVolume",
        "ec2:AttachVolume",
        "ec2:DetachVolume",
        "ec2:DeleteVolume",
        "ec2:ModifyVolume",
        "ec2:CreateSnapshot",
        "ec2:DeleteSnapshot",
        "ec2:CreateTags",
        "ec2:DeleteTags",
        "ec2:CreateSecurityGroup",
        "ec2:DeleteSecurityGroup",
        "ec2:AuthorizeSecurityGroupIngress",
        "ec2:AuthorizeSecurityGroupEgress",
        "ec2:RevokeSecurityGroupIngress",
        "ec2:RevokeSecurityGroupEgress",
        "ec2:ModifySecurityGroupRules",
        "ec2:AllocateAddress",
        "ec2:ReleaseAddress",
        "ec2:AssociateAddress",
        "ec2:DisassociateAddress",
        "ec2:CreateKeyPair",
        "ec2:ImportKeyPair",
        "ec2:DeleteKeyPair",
        "ec2:AssociateIamInstanceProfile",
        "ec2:DisassociateIamInstanceProfile",
        "ec2:ReplaceIamInstanceProfileAssociation"
      ],
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "aws:RequestedRegion": "us-east-2"
        }
      }
    }
  ]
}
```

## Verificación posterior

Cuando esté adjunta, el agente verifica con `aws iam list-attached-user-policies --user-name levertools-agent` y simulations de escritura en `us-east-2`/`us-east-1`. Si el propietario prefiere separar en dos políticas, dividir por `Sid`: `LevertoolsBasePublishing` (S3 + CloudFront base + tenant validation + ACM + IAM role) y `LevertoolsBackendEC2` (bloque EC2 + PassRole).
