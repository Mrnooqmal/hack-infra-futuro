locals {
  upload_allowed_headers = [
    "content-type",
    "x-amz-server-side-encryption",
    "x-amz-server-side-encryption-aws-kms-key-id",
  ]
}

resource "aws_s3_bucket_cors_configuration" "artifacts_uploads" {
  bucket = module.data.artifacts_bucket_name

  cors_rule {
    allowed_headers = local.upload_allowed_headers
    allowed_methods = ["PUT"]
    allowed_origins = local.allowed_origins
    expose_headers  = ["ETag"]
    max_age_seconds = var.artifacts_cors_max_age_seconds
  }
}
