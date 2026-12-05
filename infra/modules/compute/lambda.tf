resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/${local.api_function_name}"
  retention_in_days = var.log_retention_days
}

resource "aws_cloudwatch_log_group" "worker" {
  name              = "/aws/lambda/${local.worker_function_name}"
  retention_in_days = var.log_retention_days
}

resource "aws_lambda_function" "api" {
  function_name    = local.api_function_name
  role             = aws_iam_role.api.arn
  runtime          = local.lambda_runtime
  architectures    = [local.lambda_architecture]
  filename         = local.api_package.path
  source_code_hash = local.api_package.hash
  handler          = local.api_package.handler
  memory_size      = var.api_memory_mb
  timeout          = var.api_timeout_s

  environment {
    variables = local.api_environment
  }

  logging_config {
    log_format            = local.lambda_log_format
    log_group             = aws_cloudwatch_log_group.api.name
    application_log_level = var.application_log_level
    system_log_level      = var.system_log_level
  }

  depends_on = [aws_iam_role_policy.api]
}

resource "aws_lambda_function" "worker" {
  function_name                  = local.worker_function_name
  role                           = aws_iam_role.worker.arn
  runtime                        = local.lambda_runtime
  architectures                  = [local.lambda_architecture]
  filename                       = local.worker_package.path
  source_code_hash               = local.worker_package.hash
  handler                        = local.worker_package.handler
  memory_size                    = var.worker_memory_mb
  timeout                        = var.worker_timeout_s
  reserved_concurrent_executions = var.worker_reserved_concurrency

  environment {
    variables = local.worker_environment
  }

  logging_config {
    log_format            = local.lambda_log_format
    log_group             = aws_cloudwatch_log_group.worker.name
    application_log_level = var.application_log_level
    system_log_level      = var.system_log_level
  }

  lifecycle {
    precondition {
      condition     = var.report_queue_visibility_s >= local.visibility_timeout_multiplier * var.worker_timeout_s
      error_message = "The report queue visibility timeout must be at least 6 times the worker timeout."
    }
  }

  depends_on = [aws_iam_role_policy.worker]
}

resource "aws_lambda_event_source_mapping" "report_jobs" {
  event_source_arn        = var.report_queue_arn
  function_name           = aws_lambda_function.worker.arn
  enabled                 = var.worker_enabled && !local.worker_uses_placeholder
  batch_size              = var.report_batch_size
  function_response_types = ["ReportBatchItemFailures"]

  scaling_config {
    maximum_concurrency = local.worker_max_concurrency
  }

  depends_on = [aws_iam_role_policy.worker]
}
