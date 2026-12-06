locals {
  secret_parameter_suffixes = {
    anthropic  = "anthropic-api-key"
    croma      = "croma-api-key"
    elevenlabs = "elevenlabs-api-key"
  }
  secret_placeholder_value   = "unset"
  secret_placeholder_version = 1
}

resource "aws_ssm_parameter" "secret" {
  for_each = local.secret_parameter_suffixes

  name             = "/${var.name}/${each.value}"
  type             = "SecureString"
  key_id           = aws_kms_key.data.arn
  value_wo         = local.secret_placeholder_value
  value_wo_version = local.secret_placeholder_version

  lifecycle {
    ignore_changes = [key_id, value_wo_version]
  }
}
