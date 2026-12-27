resource "aws_acm_certificate" "this" {
  region            = "us-east-1"
  domain_name       = var.domain_name
  validation_method = "DNS"

  tags = merge(var.tags, {
    Name = replace(var.domain_name, "*", "wildcard")
  })

  lifecycle {
    create_before_destroy = true
  }
}
