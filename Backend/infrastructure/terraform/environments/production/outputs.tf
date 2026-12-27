output "aws_region_regional" {
  value = "us-east-2"
}

output "platform_domain" {
  value = var.platform_domain
}

output "funnels_bucket_name" {
  value = module.s3.funnels_bucket_name
}

output "funnels_bucket_arn" {
  value = module.s3.funnels_bucket_arn
}

output "funnels_bucket_regional_domain_name" {
  value = module.s3.funnels_bucket_regional_domain_name
}

output "assets_bucket_name" {
  value = module.s3.assets_bucket_name
}

output "assets_bucket_arn" {
  value = module.s3.assets_bucket_arn
}

output "assets_bucket_regional_domain_name" {
  value = module.s3.assets_bucket_regional_domain_name
}

output "acm_certificate_arn" {
  value = module.acm.certificate_arn
}

output "acm_certificate_domain_name" {
  value = module.acm.certificate_domain_name
}

output "certificate_validation_records" {
  value = module.acm.domain_validation_options
}

output "cloudfront_multitenant_distribution_id" {
  value = module.cloudfront.distribution_id
}

output "cloudfront_multitenant_distribution_arn" {
  value = module.cloudfront.distribution_arn
}

output "cloudfront_connection_group_id" {
  value = module.cloudfront.connection_group_id
}

output "cloudfront_routing_endpoint" {
  value = module.cloudfront.routing_endpoint
}

output "cloudfront_oac_id" {
  value = module.cloudfront.oac_id
}

output "cloudfront_cache_policy_html_id" {
  value = module.cloudfront.cache_policy_html_id
}

output "cloudfront_cache_policy_assets_id" {
  value = module.cloudfront.cache_policy_assets_id
}

output "cloudfront_response_headers_policy_id" {
  value = module.cloudfront.response_headers_policy_id
}

output "cloudfront_function_arn" {
  value = module.cloudfront.function_arn
}

output "backend_instance_id" {
  value = module.ec2_backend.instance_id
}

output "backend_public_ip" {
  value = module.ec2_backend.instance_public_ip
}

output "backend_public_dns" {
  value = module.ec2_backend.instance_public_dns
}

output "backend_ssh_command" {
  value = module.ec2_backend.ssh_command
}

output "backend_iam_role_arn" {
  value = module.ec2_backend.iam_role_arn
}

output "backend_iam_instance_profile_name" {
  value = module.ec2_backend.iam_instance_profile_name
}

output "backend_data_volume_id" {
  value = module.ec2_backend.data_volume_id
}

output "backend_security_group_id" {
  value = module.ec2_backend.security_group_id
}
