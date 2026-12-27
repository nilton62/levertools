variable "domain_name" {
  description = "Dominio del certificado ACM (wildcard) emitido en us-east-1."
  type        = string
}

variable "tags" {
  description = "Tags comunes aplicados a los recursos."
  type        = map(string)
  default     = {}
}
