output "api_role_arn" {
  value = aws_iam_role.api.arn

  depends_on = [aws_iam_role_policy.api]
}

output "worker_role_arn" {
  value = aws_iam_role.worker.arn

  depends_on = [aws_iam_role_policy.worker]
}

output "api_function_name" {
  value = local.api_function_name
}

output "worker_function_name" {
  value = local.worker_function_name
}

output "reports_prefix" {
  value = var.reports_prefix
}

output "decisions_prefix" {
  value = var.decisions_prefix
}

output "evidence_prefix" {
  value = var.evidence_prefix
}

output "case_documents_prefix" {
  value = local.case_documents_prefix
}

output "anthropic_secret_key" {
  value = var.anthropic_secret_key
}

output "published_data_prefix" {
  value = var.published_data_prefix
}

output "document_extractor_role_arn" {
  value = aws_iam_role.document_extractor.arn

  depends_on = [aws_iam_role_policy.document_extractor]
}

output "document_extractor_function_name" {
  value = local.document_extractor_function_name
}
