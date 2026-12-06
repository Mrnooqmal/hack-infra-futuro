output "kms_key_arn" {
  value = aws_kms_key.data.arn
}

output "artifacts_bucket_name" {
  value = aws_s3_bucket.artifacts.bucket
}

output "artifacts_bucket_arn" {
  value = aws_s3_bucket.artifacts.arn
}

output "reports_table_name" {
  value = aws_dynamodb_table.reports.name
}

output "reports_table_arn" {
  value = aws_dynamodb_table.reports.arn
}

output "reports_settlement_index" {
  value = local.reports_settlement_index
}

output "decisions_table_name" {
  value = aws_dynamodb_table.decisions.name
}

output "decisions_table_arn" {
  value = aws_dynamodb_table.decisions.arn
}

output "case_documents_table_name" {
  value = aws_dynamodb_table.case_documents.name
}

output "case_documents_table_arn" {
  value = aws_dynamodb_table.case_documents.arn
}

output "report_queue_url" {
  value = aws_sqs_queue.report_jobs.url
}

output "report_queue_arn" {
  value = aws_sqs_queue.report_jobs.arn
}

output "report_queue_visibility_timeout_seconds" {
  value = aws_sqs_queue.report_jobs.visibility_timeout_seconds
}

output "case_document_dead_letter_queue_name" {
  value = aws_sqs_queue.case_document_events_dead_letter.name
}

output "dead_letter_queue_name" {
  value = aws_sqs_queue.dead_letter.name
}

output "secret_parameter_names" {
  value = { for key, parameter in aws_ssm_parameter.secret : key => parameter.name }
}

output "secret_parameter_arns" {
  value = { for key, parameter in aws_ssm_parameter.secret : key => parameter.arn }
}

output "case_document_queue_url" {
  value = aws_sqs_queue.case_document_events.url
}

output "case_document_queue_arn" {
  value = aws_sqs_queue.case_document_events.arn
}

output "case_document_queue_max_receive_count" {
  value = var.case_document_queue_max_receive_count
}

output "case_document_extractor_timeout_seconds" {
  value = var.case_document_extractor_timeout_seconds
}
