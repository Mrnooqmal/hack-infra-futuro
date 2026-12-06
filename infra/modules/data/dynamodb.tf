locals {
  table_hash_key           = "id"
  settlement_attribute     = "settlement_id"
  document_attribute       = "document_id"
  reports_settlement_index = "${local.settlement_attribute}-index"
}

resource "aws_dynamodb_table" "reports" {
  name                        = "${var.name}-reports"
  billing_mode                = "PAY_PER_REQUEST"
  hash_key                    = local.table_hash_key
  deletion_protection_enabled = var.table_deletion_protection_enabled

  attribute {
    name = local.table_hash_key
    type = "S"
  }

  attribute {
    name = local.settlement_attribute
    type = "S"
  }

  global_secondary_index {
    name            = local.reports_settlement_index
    projection_type = "ALL"

    key_schema {
      attribute_name = local.settlement_attribute
      key_type       = "HASH"
    }
  }

  server_side_encryption {
    enabled     = true
    kms_key_arn = aws_kms_key.data.arn
  }

  point_in_time_recovery {
    enabled                 = true
    recovery_period_in_days = var.table_recovery_period_days
  }
}

resource "aws_dynamodb_table" "decisions" {
  name                        = "${var.name}-decisions"
  billing_mode                = "PAY_PER_REQUEST"
  hash_key                    = local.table_hash_key
  deletion_protection_enabled = var.table_deletion_protection_enabled

  attribute {
    name = local.table_hash_key
    type = "S"
  }

  server_side_encryption {
    enabled     = true
    kms_key_arn = aws_kms_key.data.arn
  }

  point_in_time_recovery {
    enabled                 = true
    recovery_period_in_days = var.table_recovery_period_days
  }
}

resource "aws_dynamodb_table" "case_documents" {
  name                        = "${var.name}-case-documents"
  billing_mode                = "PAY_PER_REQUEST"
  hash_key                    = local.settlement_attribute
  range_key                   = local.document_attribute
  deletion_protection_enabled = var.table_deletion_protection_enabled

  attribute {
    name = local.settlement_attribute
    type = "S"
  }

  attribute {
    name = local.document_attribute
    type = "S"
  }

  server_side_encryption {
    enabled     = true
    kms_key_arn = aws_kms_key.data.arn
  }

  point_in_time_recovery {
    enabled                 = true
    recovery_period_in_days = var.table_recovery_period_days
  }
}
