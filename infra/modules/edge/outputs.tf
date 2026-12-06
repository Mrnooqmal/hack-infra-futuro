output "site_url" {
  value = "https://${aws_cloudfront_distribution.site.domain_name}"
}

output "web_bucket_arn" {
  value = aws_s3_bucket.web.arn
}

output "web_bucket_name" {
  value = aws_s3_bucket.web.bucket
}

output "distribution_id" {
  value = aws_cloudfront_distribution.site.id
}
