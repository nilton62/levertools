locals {
  tags = {
    Project     = var.project
    Environment = var.environment
    ManagedBy   = "terraform"
  }
}

module "s3" {
  source = "../../modules/s3"

  funnels_bucket_name = var.funnels_bucket_name
  assets_bucket_name  = var.assets_bucket_name
  tags                = local.tags
}

module "acm" {
  source = "../../modules/acm"

  providers = {
    aws = aws.us_east_1
  }

  domain_name = var.certificate_domain
  tags        = local.tags
}

module "cloudfront" {
  source = "../../modules/cloudfront"

  providers = {
    aws = aws.us_east_1
  }

  project                             = var.project
  environment                         = var.environment
  platform_domain                     = var.platform_domain
  funnels_bucket_regional_domain_name = module.s3.funnels_bucket_regional_domain_name
  assets_bucket_regional_domain_name  = module.s3.assets_bucket_regional_domain_name
  acm_certificate_arn                 = module.acm.certificate_arn
  http_version                        = var.http_version
  tags                                = local.tags
}

module "ec2_backend" {
  source = "../../modules/ec2-backend"

  project             = var.project
  environment         = var.environment
  aws_region          = "us-east-2"
  availability_zone   = "us-east-2a"
  instance_type       = var.backend_instance_type
  root_volume_size    = var.backend_root_volume_size
  data_volume_size    = var.backend_data_volume_size
  admin_cidr          = var.admin_cidr
  ssh_public_key_path = var.ssh_public_key_path
  funnels_bucket_name = module.s3.funnels_bucket_name
  assets_bucket_name  = module.s3.assets_bucket_name
  tags                = local.tags
}

# Políticas de bucket con OAC: solo cloudfront.amazonaws.com y SourceArn de la MTD.
resource "aws_s3_bucket_policy" "funnels" {
  bucket = module.s3.funnels_bucket_name
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "DenyInsecureTransport"
        Effect    = "Deny"
        Principal = "*"
        Action    = "s3:*"
        Resource = [
          module.s3.funnels_bucket_arn,
          "${module.s3.funnels_bucket_arn}/*"
        ]
        Condition = {
          Bool = {
            "aws:SecureTransport" = "false"
          }
        }
      },
      {
        Sid       = "AllowCloudFrontOACRead"
        Effect    = "Allow"
        Principal = { Service = "cloudfront.amazonaws.com" }
        Action    = "s3:GetObject"
        Resource  = "${module.s3.funnels_bucket_arn}/sites/*"
        Condition = {
          StringEquals = {
            "AWS:SourceArn" = module.cloudfront.distribution_arn
          }
        }
      }
    ]
  })
}

resource "aws_s3_bucket_policy" "assets" {
  bucket = module.s3.assets_bucket_name
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "DenyInsecureTransport"
        Effect    = "Deny"
        Principal = "*"
        Action    = "s3:*"
        Resource = [
          module.s3.assets_bucket_arn,
          "${module.s3.assets_bucket_arn}/*"
        ]
        Condition = {
          Bool = {
            "aws:SecureTransport" = "false"
          }
        }
      },
      {
        Sid       = "AllowCloudFrontOACRead"
        Effect    = "Allow"
        Principal = { Service = "cloudfront.amazonaws.com" }
        Action    = "s3:GetObject"
        Resource  = "${module.s3.assets_bucket_arn}/sites/*"
        Condition = {
          StringEquals = {
            "AWS:SourceArn" = module.cloudfront.distribution_arn
          }
        }
      }
    ]
  })
}
