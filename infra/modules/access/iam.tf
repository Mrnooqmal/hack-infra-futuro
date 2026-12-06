data "aws_iam_policy_document" "lambda_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "api" {
  name               = local.api_function_name
  assume_role_policy = data.aws_iam_policy_document.lambda_assume_role.json
}

resource "aws_iam_role" "worker" {
  name               = local.worker_function_name
  assume_role_policy = data.aws_iam_policy_document.lambda_assume_role.json
}

data "aws_iam_policy_document" "api" {
  statement {
    sid       = "WriteLogs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.api.arn}:*"]
  }

  statement {
    sid       = "ReadAndCreateReports"
    actions   = ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem"]
    resources = [var.reports_table_arn]
  }

  statement {
    sid       = "ManageCaseDocuments"
    actions   = ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:Query", "dynamodb:UpdateItem"]
    resources = [var.case_documents_table_arn]
  }

  statement {
    sid       = "QueryReportsBySettlement"
    actions   = ["dynamodb:Query"]
    resources = [local.reports_index_arn]
  }

  statement {
    sid       = "ReadAndCreateDecisions"
    actions   = ["dynamodb:GetItem", "dynamodb:PutItem"]
    resources = [var.decisions_table_arn]
  }

  statement {
    sid       = "EnqueueReportJobs"
    actions   = ["sqs:SendMessage"]
    resources = [var.report_queue_arn]
  }

  statement {
    sid       = "NotifyCaseDocumentChanges"
    actions   = ["sqs:SendMessage"]
    resources = [var.case_document_queue_arn]
  }

  statement {
    sid       = "ReadArtifacts"
    actions   = ["s3:GetObject"]
    resources = [local.reports_objects_arn, local.decisions_objects_arn]
  }

  statement {
    sid       = "ListArtifacts"
    actions   = ["s3:ListBucket"]
    resources = [var.artifacts_bucket_arn]
  }

  statement {
    sid       = "WriteDecisionArtifacts"
    actions   = ["s3:PutObject"]
    resources = [local.decisions_objects_arn]
  }

  statement {
    sid       = "WriteStepConfirmationsAndReports"
    actions   = ["s3:PutObject"]
    resources = [local.reports_objects_arn]
  }

  statement {
    sid       = "UploadCaseDocuments"
    actions   = ["s3:PutObject"]
    resources = [local.case_documents_objects_arn]
  }

  statement {
    sid       = "UseDataKey"
    actions   = ["kms:Decrypt", "kms:GenerateDataKey"]
    resources = [var.kms_key_arn]

    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values   = [for service in local.api_kms_services : "${service}.${data.aws_region.current.region}.amazonaws.com"]
    }
  }

  dynamic "statement" {
    for_each = length(var.api_secret_keys) > 0 ? [1] : []

    content {
      sid       = "ReadApiSecrets"
      actions   = ["ssm:GetParameter"]
      resources = [for key in var.api_secret_keys : var.secret_parameter_arns[key]]
    }
  }

  dynamic "statement" {
    for_each = length(var.api_secret_keys) > 0 ? [1] : []

    content {
      sid       = "DecryptApiSecrets"
      actions   = ["kms:Decrypt"]
      resources = [var.kms_key_arn]

      condition {
        test     = "StringEquals"
        variable = "kms:ViaService"
        values   = ["ssm.${data.aws_region.current.region}.amazonaws.com"]
      }
    }
  }
}

data "aws_iam_policy_document" "worker" {
  statement {
    sid       = "WriteLogs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.worker.arn}:*"]
  }

  statement {
    sid       = "ConsumeReportJobs"
    actions   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes"]
    resources = [var.report_queue_arn]
  }

  statement {
    sid       = "ReadAndUpdateReports"
    actions   = ["dynamodb:GetItem", "dynamodb:UpdateItem"]
    resources = [var.reports_table_arn]
  }

  statement {
    sid       = "ReadCaseDocuments"
    actions   = ["dynamodb:GetItem", "dynamodb:Query"]
    resources = [var.case_documents_table_arn]
  }

  statement {
    sid       = "ReadArtifacts"
    actions   = ["s3:GetObject"]
    resources = [local.evidence_objects_arn, local.reports_objects_arn]
  }

  statement {
    sid       = "ListArtifacts"
    actions   = ["s3:ListBucket"]
    resources = [var.artifacts_bucket_arn]
  }

  statement {
    sid       = "WriteReportArtifacts"
    actions   = ["s3:PutObject"]
    resources = [local.reports_objects_arn]
  }

  statement {
    sid       = "ReadPublishedData"
    actions   = ["s3:GetObject"]
    resources = ["${var.published_data_bucket_arn}/${var.published_data_prefix}*"]
  }

  statement {
    sid       = "ReadWorkerSecrets"
    actions   = ["ssm:GetParameter"]
    resources = [for key in var.worker_secret_keys : var.secret_parameter_arns[key]]
  }

  statement {
    sid       = "UseDataKey"
    actions   = ["kms:Decrypt", "kms:GenerateDataKey"]
    resources = [var.kms_key_arn]

    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values   = [for service in local.worker_kms_services : "${service}.${data.aws_region.current.region}.amazonaws.com"]
    }
  }

  dynamic "statement" {
    for_each = var.enable_bedrock ? [1] : []

    content {
      sid       = "InvokeBedrockModels"
      actions   = ["bedrock:InvokeModel"]
      resources = var.bedrock_model_arns
    }
  }
}

resource "aws_iam_role_policy" "api" {
  name   = local.api_function_name
  role   = aws_iam_role.api.id
  policy = data.aws_iam_policy_document.api.json
}

resource "aws_iam_role_policy" "worker" {
  name   = local.worker_function_name
  role   = aws_iam_role.worker.id
  policy = data.aws_iam_policy_document.worker.json
}

resource "aws_iam_role" "document_extractor" {
  name               = local.document_extractor_function_name
  assume_role_policy = data.aws_iam_policy_document.lambda_assume_role.json
}

data "aws_iam_policy_document" "document_extractor" {
  statement {
    sid       = "WriteLogs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.document_extractor.arn}:*"]
  }

  statement {
    sid       = "ConsumeCaseDocumentEvents"
    actions   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes"]
    resources = [var.case_document_queue_arn]
  }

  statement {
    sid       = "ReadAndUpdateCaseDocuments"
    actions   = ["dynamodb:GetItem", "dynamodb:UpdateItem", "dynamodb:Query"]
    resources = [var.case_documents_table_arn]
  }

  statement {
    sid       = "ReadCaseDocumentFiles"
    actions   = ["s3:GetObject"]
    resources = [local.case_documents_objects_arn]
  }

  statement {
    sid       = "WriteCaseDocumentFiles"
    actions   = ["s3:PutObject"]
    resources = [local.case_document_clean_objects_arn]
  }

  statement {
    sid       = "ReadPublishedDataForReview"
    actions   = ["s3:GetObject"]
    resources = ["${var.published_data_bucket_arn}/${var.published_data_prefix}*"]
  }

  statement {
    sid       = "FindLatestReportBySettlement"
    actions   = ["dynamodb:Query"]
    resources = [local.reports_index_arn]
  }

  statement {
    sid       = "ReadAndUpdateReportFiles"
    actions   = ["s3:GetObject", "s3:PutObject"]
    resources = [local.reports_objects_arn]
  }

  statement {
    sid       = "UseDataKey"
    actions   = ["kms:Decrypt", "kms:GenerateDataKey"]
    resources = [var.kms_key_arn]

    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values   = [for service in local.document_extractor_kms_services : "${service}.${data.aws_region.current.region}.amazonaws.com"]
    }
  }

  statement {
    sid       = "ReadExtractorSecrets"
    actions   = ["ssm:GetParameter"]
    resources = [for key in var.document_extractor_secret_keys : var.secret_parameter_arns[key]]
  }

  statement {
    sid       = "DecryptExtractorSecrets"
    actions   = ["kms:Decrypt"]
    resources = [var.kms_key_arn]

    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values   = ["ssm.${data.aws_region.current.region}.amazonaws.com"]
    }
  }
}

resource "aws_iam_role_policy" "document_extractor" {
  name   = local.document_extractor_function_name
  role   = aws_iam_role.document_extractor.id
  policy = data.aws_iam_policy_document.document_extractor.json
}
