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

variable "aws_region" {
  description = "Región AWS para los recursos regionales (SCP permite us-east-2)."
  type        = string
  default     = "us-east-2"
}

variable "availability_zone" {
  description = "Zona de disponibilidad de la subred por defecto."
  type        = string
  default     = "us-east-2a"
}

variable "instance_type" {
  description = "Tipo de instancia EC2 del backend."
  type        = string
  default     = "t3.medium"
}

variable "instance_name" {
  description = "Nombre (tag Name) de la instancia EC2."
  type        = string
  default     = "lt-prod-backend"
}

variable "security_group_name" {
  description = "Nombre del Security Group del backend."
  type        = string
  default     = "lt-prod-backend-sg"
}

variable "root_volume_size" {
  description = "Tamaño en GB del volumen raíz gp3."
  type        = number
  default     = 30
}

variable "data_volume_size" {
  description = "Tamaño en GB del volumen EBS de datos (PostgreSQL y backups)."
  type        = number
  default     = 40
}

variable "admin_cidr" {
  description = "CIDR permitido para SSH (IP del administrador/operador)."
  type        = string
}

variable "ssh_public_key_path" {
  description = "Ruta local a la clave pública SSH que se registra como key pair."
  type        = string
  default     = "~/.ssh/levertools-prod.pub"
}

variable "key_name" {
  description = "Nombre del key pair EC2."
  type        = string
  default     = "levertools-prod-backend"
}

variable "funnels_bucket_name" {
  description = "Bucket S3 de HTML/CSS/JS."
  type        = string
}

variable "assets_bucket_name" {
  description = "Bucket S3 de assets."
  type        = string
}

variable "tags" {
  description = "Tags comunes de Terraform."
  type        = map(string)
  default     = {}
}
