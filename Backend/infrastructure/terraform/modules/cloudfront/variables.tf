variable "project" {
  description = "Nombre del proyecto (prefijo de nombres)."
  type        = string
}

variable "environment" {
  description = "Entorno (production/staging)."
  type        = string
}

variable "platform_domain" {
  description = "Dominio base de subdominios de funnels (sin comodín)."
  type        = string
}

variable "funnels_bucket_regional_domain_name" {
  description = "Dominio regional S3 del bucket de funnels (us-east-2)."
  type        = string
}

variable "assets_bucket_regional_domain_name" {
  description = "Dominio regional S3 del bucket de assets (us-east-2)."
  type        = string
}

variable "acm_certificate_arn" {
  description = "ARN del certificado wildcard ACM en us-east-1 (debe estar ISSUED)."
  type        = string
}

variable "http_version" {
  description = "Versión HTTP del viewer para la MTD (http2, http2and3 o http3)."
  type        = string
  default     = "http2and3"
}

variable "tags" {
  description = "Tags comunes aplicados a los recursos."
  type        = map(string)
  default     = {}
}
