locals {
  name = "${var.name_prefix}-${var.stage}"
}

module "data" {
  source = "./modules/data"

  name = local.name
}

module "edge" {
  source = "./modules/edge"

  name         = local.name
  api_endpoint = module.compute.api_endpoint
}

module "compute" {
  source = "./modules/compute"

  name                        = local.name
  stage                       = var.stage
  allowed_origins             = concat([module.edge.site_url], var.extra_allowed_origins)
  cors_allowed_origins        = var.extra_allowed_origins
  api_package_path            = var.api_package_path
  worker_package_path         = var.worker_package_path
  kms_key_arn                 = module.data.kms_key_arn
  artifacts_bucket_name       = module.data.artifacts_bucket_name
  artifacts_bucket_arn        = module.data.artifacts_bucket_arn
  reports_table_name          = module.data.reports_table_name
  reports_table_arn           = module.data.reports_table_arn
  reports_settlement_index    = module.data.reports_settlement_index
  decisions_table_name        = module.data.decisions_table_name
  decisions_table_arn         = module.data.decisions_table_arn
  report_queue_url            = module.data.report_queue_url
  report_queue_arn            = module.data.report_queue_arn
  report_queue_visibility_s   = module.data.report_queue_visibility_timeout_seconds
  secret_parameter_names      = module.data.secret_parameter_names
  secret_parameter_arns       = module.data.secret_parameter_arns
  anthropic_model_report      = var.anthropic_model_report
  anthropic_model_extract     = var.anthropic_model_extract
  enable_bedrock              = var.enable_bedrock
  bedrock_model_arns          = var.bedrock_model_arns
  worker_reserved_concurrency = var.worker_reserved_concurrency
  worker_enabled              = var.worker_enabled
  log_retention_days          = var.log_retention_days
}

module "ops" {
  source = "./modules/ops"

  name                   = local.name
  project_tag            = var.project_tag
  alert_email            = var.alert_email
  monthly_budget_usd     = var.monthly_budget_usd
  dead_letter_queue_name = module.data.dead_letter_queue_name
  api_function_name      = module.compute.api_function_name
  worker_function_name   = module.compute.worker_function_name
  api_id                 = module.compute.api_id
}
