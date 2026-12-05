data "aws_region" "current" {}

locals {
  api_function_name    = "${var.name}-api"
  worker_function_name = "${var.name}-report-worker"

  lambda_runtime      = "nodejs22.x"
  lambda_architecture = "arm64"
  lambda_log_format   = "JSON"
  placeholder_handler = "index.handler"

  api_uses_placeholder    = var.api_package_path == null
  worker_uses_placeholder = var.worker_package_path == null

  visibility_timeout_multiplier = 6
  event_source_max_concurrency  = 1000

  worker_max_concurrency = (
    var.worker_reserved_concurrency == -1
    ? var.worker_unreserved_max_concurrency
    : min(var.worker_reserved_concurrency, local.event_source_max_concurrency)
  )

  shared_environment = {
    APP_STAGE             = var.stage
    ALLOWED_ORIGINS       = join(",", var.allowed_origins)
    REPORTS_TABLE_NAME    = var.reports_table_name
    ARTIFACTS_BUCKET_NAME = var.artifacts_bucket_name
    REPORTS_PREFIX        = var.reports_prefix
  }

  api_secret_environment = {
    for key in var.api_secret_keys :
    "${upper(key)}_API_KEY_PARAMETER_NAME" => var.secret_parameter_names[key]
  }

  api_environment = merge(local.shared_environment, local.api_secret_environment, {
    REPORTS_SETTLEMENT_INDEX_NAME = var.reports_settlement_index
    DECISIONS_TABLE_NAME          = var.decisions_table_name
    DECISIONS_PREFIX              = var.decisions_prefix
    REPORT_QUEUE_URL              = var.report_queue_url
  })

  worker_environment = merge(local.shared_environment, {
    EVIDENCE_PREFIX                  = var.evidence_prefix
    ANTHROPIC_API_KEY_PARAMETER_NAME = var.secret_parameter_names[var.anthropic_secret_key]
    ANTHROPIC_MODEL_REPORT           = var.anthropic_model_report
    ANTHROPIC_MODEL_EXTRACT          = var.anthropic_model_extract
    BEDROCK_ENABLED                  = tostring(var.enable_bedrock)
  })

  reports_objects_arn   = "${var.artifacts_bucket_arn}/${var.reports_prefix}*"
  decisions_objects_arn = "${var.artifacts_bucket_arn}/${var.decisions_prefix}*"
  evidence_objects_arn  = "${var.artifacts_bucket_arn}/${var.evidence_prefix}*"

  reports_index_arn = "${var.reports_table_arn}/index/${var.reports_settlement_index}"

  api_kms_services    = ["dynamodb", "s3", "sqs"]
  worker_kms_services = ["dynamodb", "s3", "sqs", "ssm"]

  routes = toset([
    "GET /api/reports/{settlementId}",
    "POST /api/reports",
    "POST /api/decisions",
    "GET /api/decisions/{id}",
    "POST /api/voice/query",
    "GET /api/health",
  ])

  access_log_format = jsonencode({
    request_id          = "$context.requestId"
    request_time_epoch  = "$context.requestTimeEpoch"
    route_key           = "$context.routeKey"
    status              = "$context.status"
    response_length     = "$context.responseLength"
    response_latency    = "$context.responseLatency"
    integration_status  = "$context.integrationStatus"
    integration_latency = "$context.integration.latency"
    integration_error   = "$context.integrationErrorMessage"
  })
}
