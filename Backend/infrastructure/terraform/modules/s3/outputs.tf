output "funnels_bucket_name" {
  value = aws_s3_bucket.this["funnels"].bucket
}

output "funnels_bucket_arn" {
  value = aws_s3_bucket.this["funnels"].arn
}

output "funnels_bucket_regional_domain_name" {
  value = aws_s3_bucket.this["funnels"].bucket_regional_domain_name
}

output "assets_bucket_name" {
  value = aws_s3_bucket.this["assets"].bucket
}

output "assets_bucket_arn" {
  value = aws_s3_bucket.this["assets"].arn
}

output "assets_bucket_regional_domain_name" {
  value = aws_s3_bucket.this["assets"].bucket_regional_domain_name
}
