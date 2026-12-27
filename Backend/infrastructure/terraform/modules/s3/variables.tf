variable "funnels_bucket_name" {
  description = "Nombre global del bucket S3 de HTML/CSS/JS."
  type        = string
}

variable "assets_bucket_name" {
  description = "Nombre global del bucket S3 de imágenes y recursos."
  type        = string
}

variable "tags" {
  description = "Tags comunes aplicados a los recursos."
  type        = map(string)
  default     = {}
}
