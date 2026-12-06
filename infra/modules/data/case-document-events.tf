locals {
  case_document_queue_name = "${var.name}-case-document-events"
}

resource "aws_sqs_queue" "case_document_events_dead_letter" {
  name                      = "${local.case_document_queue_name}-dlq"
  message_retention_seconds = var.dead_letter_retention_seconds
  sqs_managed_sse_enabled   = true
}

resource "aws_sqs_queue" "case_document_events" {
  name                       = local.case_document_queue_name
  visibility_timeout_seconds = var.case_document_extractor_timeout_seconds * var.case_document_queue_visibility_multiplier
  message_retention_seconds  = var.queue_retention_seconds
  receive_wait_time_seconds  = var.queue_receive_wait_seconds
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.case_document_events_dead_letter.arn
    maxReceiveCount     = var.case_document_queue_max_receive_count
  })
}

resource "aws_sqs_queue_redrive_allow_policy" "case_document_events_dead_letter" {
  queue_url = aws_sqs_queue.case_document_events_dead_letter.id

  redrive_allow_policy = jsonencode({
    redrivePermission = "byQueue"
    sourceQueueArns   = [aws_sqs_queue.case_document_events.arn]
  })
}

data "aws_iam_policy_document" "case_document_events" {
  statement {
    sid       = "AllowArtifactsBucketNotifications"
    actions   = ["sqs:SendMessage"]
    resources = [aws_sqs_queue.case_document_events.arn]

    principals {
      type        = "Service"
      identifiers = ["s3.amazonaws.com"]
    }

    condition {
      test     = "ArnEquals"
      variable = "aws:SourceArn"
      values   = [aws_s3_bucket.artifacts.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }
  }
}

resource "aws_sqs_queue_policy" "case_document_events" {
  queue_url = aws_sqs_queue.case_document_events.id
  policy    = data.aws_iam_policy_document.case_document_events.json
}

resource "aws_s3_bucket_notification" "artifacts" {
  bucket = aws_s3_bucket.artifacts.id

  queue {
    queue_arn     = aws_sqs_queue.case_document_events.arn
    events        = ["s3:ObjectCreated:*"]
    filter_prefix = var.case_documents_prefix
    filter_suffix = var.case_document_original_suffix
  }

  depends_on = [aws_sqs_queue_policy.case_document_events]
}
