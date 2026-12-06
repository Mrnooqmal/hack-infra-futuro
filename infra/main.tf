locals {
  name               = "${var.name_prefix}-${var.stage}"
  backend_stack_name = "${var.backend_service_name}-${var.stage}"
  api_endpoint       = var.connect_backend ? data.aws_cloudformation_stack.backend[0].outputs["HttpApiUrl"] : null
  allowed_origins    = concat([module.edge.site_url], var.extra_allowed_origins)
  api_id             = var.connect_backend ? split(".", trimprefix(local.api_endpoint, "https://"))[0] : null
}

data "aws_cloudformation_stack" "backend" {
  count = var.connect_backend ? 1 : 0

  name = local.backend_stack_name
}

module "data" {
  source = "./modules/data"

  name                                    = local.name
  case_documents_prefix                   = module.access.case_documents_prefix
  case_document_extractor_timeout_seconds = var.case_document_extractor_timeout_seconds
  case_document_queue_max_receive_count   = var.case_document_queue_max_receive_count
}

module "edge" {
  source = "./modules/edge"

  name         = local.name
  api_endpoint = local.api_endpoint
}

module "access" {
  source = "./modules/access"

  name                      = local.name
  kms_key_arn               = module.data.kms_key_arn
  artifacts_bucket_arn      = module.data.artifacts_bucket_arn
  reports_table_arn         = module.data.reports_table_arn
  reports_settlement_index  = module.data.reports_settlement_index
  decisions_table_arn       = module.data.decisions_table_arn
  case_documents_table_arn  = module.data.case_documents_table_arn
  report_queue_arn          = module.data.report_queue_arn
  case_document_queue_arn   = module.data.case_document_queue_arn
  secret_parameter_arns     = module.data.secret_parameter_arns
  api_secret_keys           = ["anthropic"]
  published_data_bucket_arn = module.edge.web_bucket_arn
  enable_bedrock            = var.enable_bedrock
  bedrock_model_arns        = var.bedrock_model_arns
  log_retention_days        = var.log_retention_days
}

module "ops" {
  source = "./modules/ops"

  name                                 = local.name
  project_tag                          = var.project_tag
  alert_email                          = var.alert_email
  monthly_budget_usd                   = var.monthly_budget_usd
  dead_letter_queue_name               = module.data.dead_letter_queue_name
  case_document_dead_letter_queue_name = module.data.case_document_dead_letter_queue_name
  document_extractor_function_name     = module.access.document_extractor_function_name
  api_function_name                    = module.access.api_function_name
  worker_function_name                 = module.access.worker_function_name
  api_id                               = local.api_id
}
