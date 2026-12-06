locals {
  backend_settings = {
    "api-role-arn"                          = module.access.api_role_arn
    "worker-role-arn"                       = module.access.worker_role_arn
    "api-function-name"                     = module.access.api_function_name
    "document-extractor-role-arn"           = module.access.document_extractor_role_arn
    "document-extractor-function-name"      = module.access.document_extractor_function_name
    "document-extractor-timeout-seconds"    = tostring(module.data.case_document_extractor_timeout_seconds)
    "case-document-queue-url"               = module.data.case_document_queue_url
    "case-document-queue-arn"               = module.data.case_document_queue_arn
    "case-document-queue-max-receive-count" = tostring(module.data.case_document_queue_max_receive_count)
    "worker-function-name"                  = module.access.worker_function_name
    "allowed-origins"                       = join(",", local.allowed_origins)
    "reports-table-name"                    = module.data.reports_table_name
    "reports-settlement-index"              = module.data.reports_settlement_index
    "decisions-table-name"                  = module.data.decisions_table_name
    "case-documents-table-name"             = module.data.case_documents_table_name
    "case-documents-prefix"                 = module.access.case_documents_prefix
    "data-key-arn"                          = module.data.kms_key_arn
    "artifacts-bucket-name"                 = module.data.artifacts_bucket_name
    "reports-prefix"                        = module.access.reports_prefix
    "decisions-prefix"                      = module.access.decisions_prefix
    "evidence-prefix"                       = module.access.evidence_prefix
    "report-queue-url"                      = module.data.report_queue_url
    "report-queue-arn"                      = module.data.report_queue_arn
    "anthropic-key-parameter-name"          = module.data.secret_parameter_names[module.access.anthropic_secret_key]
    "bedrock-enabled"                       = tostring(var.enable_bedrock)
    "published-data-bucket-name"            = module.edge.web_bucket_name
    "published-data-prefix"                 = module.access.published_data_prefix
    "croma-key-parameter-name"              = module.data.secret_parameter_names["croma"]
  }
}

resource "aws_ssm_parameter" "backend_setting" {
  for_each = local.backend_settings

  name  = "/${local.name}/config/${each.key}"
  type  = "String"
  value = each.value
}
