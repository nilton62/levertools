output "distribution_id" {
  value = aws_cloudfront_multitenant_distribution.this.id
}

output "distribution_arn" {
  value = aws_cloudfront_multitenant_distribution.this.arn
}

output "distribution_status" {
  value = aws_cloudfront_multitenant_distribution.this.status
}

output "connection_group_id" {
  value = aws_cloudfront_connection_group.this.id
}

output "connection_group_arn" {
  value = aws_cloudfront_connection_group.this.arn
}

output "routing_endpoint" {
  value = aws_cloudfront_connection_group.this.routing_endpoint
}

output "oac_id" {
  value = aws_cloudfront_origin_access_control.this.id
}

output "cache_policy_html_id" {
  value = aws_cloudfront_cache_policy.html.id
}

output "cache_policy_assets_id" {
  value = aws_cloudfront_cache_policy.assets.id
}

output "response_headers_policy_id" {
  value = aws_cloudfront_response_headers_policy.security.id
}

output "function_arn" {
  value = aws_cloudfront_function.path_rewrite.arn
}
