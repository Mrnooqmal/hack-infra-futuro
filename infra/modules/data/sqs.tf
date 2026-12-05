locals {
  report_queue_name = "${var.name}-report-jobs"
}

resource "aws_sqs_queue" "dead_letter" {
  name                              = "${local.report_queue_name}-dlq"
  message_retention_seconds         = var.dead_letter_retention_seconds
  kms_master_key_id                 = aws_kms_key.data.arn
  kms_data_key_reuse_period_seconds = var.queue_data_key_reuse_seconds
}

resource "aws_sqs_queue" "report_jobs" {
  name                              = local.report_queue_name
  visibility_timeout_seconds        = var.worker_timeout_seconds * var.queue_visibility_timeout_multiplier
  message_retention_seconds         = var.queue_retention_seconds
  receive_wait_time_seconds         = var.queue_receive_wait_seconds
  kms_master_key_id                 = aws_kms_key.data.arn
  kms_data_key_reuse_period_seconds = var.queue_data_key_reuse_seconds

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.dead_letter.arn
    maxReceiveCount     = var.queue_max_receive_count
  })
}

resource "aws_sqs_queue_redrive_allow_policy" "dead_letter" {
  queue_url = aws_sqs_queue.dead_letter.id

  redrive_allow_policy = jsonencode({
    redrivePermission = "byQueue"
    sourceQueueArns   = [aws_sqs_queue.report_jobs.arn]
  })
}
