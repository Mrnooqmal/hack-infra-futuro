locals {
  alarm_comparison_operator = "GreaterThanThreshold"
  alarm_missing_data        = "notBreaching"
  alarm_actions             = [aws_sns_topic.alerts.arn]

  lambda_function_names = {
    api                = var.api_function_name
    worker             = var.worker_function_name
    document_extractor = var.document_extractor_function_name
  }
}

resource "aws_cloudwatch_metric_alarm" "dead_letter_messages" {
  alarm_name          = "${var.name}-dead-letter-messages"
  alarm_description   = "Messages are visible in the dead letter queue."
  namespace           = "AWS/SQS"
  metric_name         = "ApproximateNumberOfMessagesVisible"
  statistic           = "Maximum"
  comparison_operator = local.alarm_comparison_operator
  threshold           = var.dead_letter_alarm.threshold
  period              = var.dead_letter_alarm.period_seconds
  evaluation_periods  = var.dead_letter_alarm.evaluation_periods
  treat_missing_data  = local.alarm_missing_data
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions

  dimensions = {
    QueueName = var.dead_letter_queue_name
  }
}

resource "aws_cloudwatch_metric_alarm" "case_document_dead_letter_messages" {
  alarm_name          = "${var.name}-case-document-dead-letter-messages"
  alarm_description   = "Messages are visible in the case document dead letter queue."
  namespace           = "AWS/SQS"
  metric_name         = "ApproximateNumberOfMessagesVisible"
  statistic           = "Maximum"
  comparison_operator = local.alarm_comparison_operator
  threshold           = var.dead_letter_alarm.threshold
  period              = var.dead_letter_alarm.period_seconds
  evaluation_periods  = var.dead_letter_alarm.evaluation_periods
  treat_missing_data  = local.alarm_missing_data
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions

  dimensions = {
    QueueName = var.case_document_dead_letter_queue_name
  }
}

resource "aws_cloudwatch_metric_alarm" "lambda_errors" {
  for_each = local.lambda_function_names

  alarm_name          = "${var.name}-${each.key}-lambda-errors"
  alarm_description   = "The ${each.key} Lambda function is reporting errors."
  namespace           = "AWS/Lambda"
  metric_name         = "Errors"
  statistic           = "Sum"
  comparison_operator = local.alarm_comparison_operator
  threshold           = var.lambda_errors_alarm.threshold
  period              = var.lambda_errors_alarm.period_seconds
  evaluation_periods  = var.lambda_errors_alarm.evaluation_periods
  treat_missing_data  = local.alarm_missing_data
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions

  dimensions = {
    FunctionName = each.value
  }
}

resource "aws_cloudwatch_metric_alarm" "api_server_errors" {
  count = var.api_id == null ? 0 : 1

  alarm_name          = "${var.name}-api-5xx"
  alarm_description   = "The HTTP API is returning 5xx responses."
  namespace           = "AWS/ApiGateway"
  metric_name         = "5xx"
  statistic           = "Sum"
  comparison_operator = local.alarm_comparison_operator
  threshold           = var.api_server_errors_alarm.threshold
  period              = var.api_server_errors_alarm.period_seconds
  evaluation_periods  = var.api_server_errors_alarm.evaluation_periods
  treat_missing_data  = local.alarm_missing_data
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions

  dimensions = {
    ApiId = var.api_id
  }
}
