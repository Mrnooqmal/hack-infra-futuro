data "aws_region" "current" {}

locals {
  api_function_name                = "${var.name}-api"
  worker_function_name             = "${var.name}-report-worker"
  document_extractor_function_name = "${var.name}-document-extractor"

  reports_objects_arn   = "${var.artifacts_bucket_arn}/${var.reports_prefix}*"
  decisions_objects_arn = "${var.artifacts_bucket_arn}/${var.decisions_prefix}*"
  evidence_objects_arn  = "${var.artifacts_bucket_arn}/${var.evidence_prefix}*"

  case_documents_prefix      = "${var.evidence_prefix}${var.case_documents_subprefix}"
  case_documents_objects_arn = "${var.artifacts_bucket_arn}/${local.case_documents_prefix}*"

  case_document_clean_objects_arn = "${var.artifacts_bucket_arn}/${local.case_documents_prefix}*/*/${var.case_document_clean_object}"

  reports_index_arn = "${var.reports_table_arn}/index/${var.reports_settlement_index}"

  api_kms_services    = ["dynamodb", "s3", "sqs"]
  worker_kms_services = ["dynamodb", "s3", "sqs", "ssm"]

  document_extractor_kms_services = ["dynamodb", "s3"]
}
