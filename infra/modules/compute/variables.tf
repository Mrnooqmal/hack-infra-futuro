variable "name" {
  type = string
}

variable "stage" {
  type = string
}

variable "allowed_origins" {
  type = list(string)
}

variable "cors_allowed_origins" {
  type = list(string)
}

variable "api_package_path" {
  type    = string
  default = null
}

variable "worker_package_path" {
  type    = string
  default = null
}

variable "kms_key_arn" {
  type = string
}

variable "artifacts_bucket_name" {
  type = string
}

variable "artifacts_bucket_arn" {
  type = string
}

variable "reports_table_name" {
  type = string
}

variable "reports_table_arn" {
  type = string
}

variable "reports_settlement_index" {
  type = string
}

variable "decisions_table_name" {
  type = string
}

variable "decisions_table_arn" {
  type = string
}

variable "report_queue_url" {
  type = string
}

variable "report_queue_arn" {
  type = string
}

variable "report_queue_visibility_s" {
  type = number
}

variable "secret_parameter_names" {
  type = map(string)
}

variable "secret_parameter_arns" {
  type = map(string)
}

variable "anthropic_model_report" {
  type = string
}

variable "anthropic_model_extract" {
  type = string
}

variable "enable_bedrock" {
  type = bool
}

variable "bedrock_model_arns" {
  type = list(string)

  validation {
    condition     = !var.enable_bedrock || length(var.bedrock_model_arns) > 0
    error_message = "bedrock_model_arns must not be empty when enable_bedrock is true."
  }
}

variable "worker_reserved_concurrency" {
  type = number

  validation {
    condition     = var.worker_reserved_concurrency == -1 || var.worker_reserved_concurrency >= 2
    error_message = "worker_reserved_concurrency must be -1 (unreserved) or at least 2."
  }
}

variable "log_retention_days" {
  type = number
}

variable "api_handler" {
  type    = string
  default = "index.handler"
}

variable "worker_handler" {
  type    = string
  default = "index.handler"
}

variable "api_memory_mb" {
  type    = number
  default = 512
}

variable "worker_memory_mb" {
  type    = number
  default = 1024
}

variable "api_timeout_s" {
  type    = number
  default = 10

  validation {
    condition     = var.api_timeout_s > 0 && var.api_timeout_s <= 30
    error_message = "api_timeout_s must be between 1 and 30, the HTTP API integration limit."
  }
}

variable "worker_timeout_s" {
  type    = number
  default = 120
}

variable "application_log_level" {
  type    = string
  default = "INFO"
}

variable "system_log_level" {
  type    = string
  default = "INFO"
}

variable "report_batch_size" {
  type    = number
  default = 1

  validation {
    condition     = var.report_batch_size >= 1 && var.report_batch_size <= 10
    error_message = "report_batch_size must be between 1 and 10."
  }
}

variable "worker_unreserved_max_concurrency" {
  type    = number
  default = 5

  validation {
    condition     = var.worker_unreserved_max_concurrency >= 2 && var.worker_unreserved_max_concurrency <= 1000
    error_message = "worker_unreserved_max_concurrency must be between 2 and 1000."
  }
}

variable "reports_prefix" {
  type    = string
  default = "reports/"

  validation {
    condition     = can(regex("^[^*?]+/$", var.reports_prefix))
    error_message = "reports_prefix must end with a slash and contain no wildcards."
  }
}

variable "decisions_prefix" {
  type    = string
  default = "decisions/"

  validation {
    condition     = can(regex("^[^*?]+/$", var.decisions_prefix))
    error_message = "decisions_prefix must end with a slash and contain no wildcards."
  }
}

variable "evidence_prefix" {
  type    = string
  default = "evidence/"

  validation {
    condition     = can(regex("^[^*?]+/$", var.evidence_prefix))
    error_message = "evidence_prefix must end with a slash and contain no wildcards."
  }
}

variable "anthropic_secret_key" {
  type    = string
  default = "anthropic"
}

variable "api_secret_keys" {
  type    = set(string)
  default = []
}

variable "default_throttling_rate_limit" {
  type    = number
  default = 20
}

variable "default_throttling_burst_limit" {
  type    = number
  default = 40
}

variable "route_throttling" {
  type = map(object({
    rate_limit  = number
    burst_limit = number
  }))
  default = {
    "POST /api/reports" = {
      rate_limit  = 1
      burst_limit = 3
    }
    "POST /api/decisions" = {
      rate_limit  = 5
      burst_limit = 10
    }
    "POST /api/voice/query" = {
      rate_limit  = 5
      burst_limit = 10
    }
  }
}

variable "cors_allowed_methods" {
  type    = list(string)
  default = ["GET", "POST", "OPTIONS"]
}

variable "cors_allowed_headers" {
  type    = list(string)
  default = ["content-type", "idempotency-key"]
}

variable "cors_max_age_s" {
  type    = number
  default = 600
}

variable "worker_enabled" {
  type    = bool
  default = true
}
