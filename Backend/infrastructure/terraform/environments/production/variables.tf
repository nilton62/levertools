variable "aws_profile" {
  description = "Perfil local de AWS CLI para Terraform."
  type        = string
  default     = "levertools"
}

variable "project" {
  description = "Prefijo lógico del proyecto."
  type        = string
  default     = "levertools"
}

variable "environment" {
  description = "Entorno desplegado."
  type        = string
  default     = "production"
}

variable "platform_domain" {
  description = "Dominio base de los subdominios de funnels (Namecheap)."
  type        = string
  default     = "levertools-sand.website"
}

variable "certificate_domain" {
  description = "Dominio del certificado wildcard compartido de la MTD."
  type        = string
  default     = "*.levertools-sand.website"
}

variable "funnels_bucket_name" {
  description = "Nombre global del bucket de HTML/CSS/JS."
  type        = string
  default     = "levertools-prod-funnels-024902988681"
}

variable "assets_bucket_name" {
  description = "Nombre global del bucket de imágenes/recursos."
  type        = string
  default     = "levertools-prod-assets-024902988681"
}

variable "http_version" {
  description = "Versión HTTP del viewer para la MTD."
  type        = string
  default     = "http2and3"
}

variable "admin_cidr" {
  description = "CIDR permitido para SSH en la EC2 del backend."
  type        = string
}

variable "ssh_public_key_path" {
  description = "Ruta local a la clave pública SSH del backend."
  type        = string
  default     = "~/.ssh/levertools-prod.pub"
}

variable "backend_instance_type" {
  description = "Tipo de instancia EC2 del backend."
  type        = string
  default     = "t3.medium"
}

variable "backend_root_volume_size" {
  description = "Tamaño del volumen raíz de la EC2 (GB)."
  type        = number
  default     = 30
}

variable "backend_data_volume_size" {
  description = "Tamaño del volumen EBS de datos de PostgreSQL/backups (GB)."
  type        = number
  default     = 40
}
