output "certificate_arn" {
  value = aws_acm_certificate.this.arn
}

output "certificate_domain_name" {
  value = aws_acm_certificate.this.domain_name
}

output "domain_validation_options" {
  value = aws_acm_certificate.this.domain_validation_options
}
