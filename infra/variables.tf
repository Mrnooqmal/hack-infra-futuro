variable "aws_region" {
  type    = string
  default = "us-east-1"
}

variable "project_tag" {
  type    = string
  default = "hif-2026"
}

variable "name_prefix" {
  type    = string
  default = "hif"

  validation {
    condition     = can(regex("^[a-z0-9][a-z0-9-]{0,18}[a-z0-9]$", var.name_prefix))
    error_message = "name_prefix must be 2 to 20 lowercase letters, digits or hyphens, starting and ending with a letter or digit."
  }
}

variable "stage" {
  type    = string
  default = "dev"

  validation {
    condition     = can(regex("^[a-z0-9]{2,8}$", var.stage))
    error_message = "stage must be 2 to 8 lowercase letters or digits."
  }
}

variable "extra_allowed_origins" {
  type    = list(string)
  default = []
}

variable "alert_email" {
  type = string

  validation {
    condition     = can(regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", var.alert_email))
    error_message = "alert_email must be a valid email address."
  }
}

variable "monthly_budget_usd" {
  type = number

  validation {
    condition     = var.monthly_budget_usd > 0
    error_message = "monthly_budget_usd must be greater than zero."
  }
}

variable "enable_bedrock" {
  type    = bool
  default = false
}

variable "bedrock_model_arns" {
  type    = list(string)
  default = []
}

variable "log_retention_days" {
  type    = number
  default = 14
}

variable "connect_backend" {
  type    = bool
  default = false
}

variable "backend_service_name" {
  type    = string
  default = "hif-backend"
}

variable "artifacts_cors_max_age_seconds" {
  type    = number
  default = 3600

  validation {
    condition     = var.artifacts_cors_max_age_seconds > 0
    error_message = "artifacts_cors_max_age_seconds must be greater than zero."
  }
}

variable "case_document_extractor_timeout_seconds" {
  type    = number
  default = 300

  validation {
    condition     = var.case_document_extractor_timeout_seconds > 0 && var.case_document_extractor_timeout_seconds <= 900
    error_message = "case_document_extractor_timeout_seconds must be between 1 and 900."
  }
}

variable "case_document_queue_max_receive_count" {
  type    = number
  default = 3

  validation {
    condition     = var.case_document_queue_max_receive_count >= 1
    error_message = "case_document_queue_max_receive_count must be at least 1."
  }
}
