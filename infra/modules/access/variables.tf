variable "name" {
  type = string
}

variable "kms_key_arn" {
  type = string
}

variable "artifacts_bucket_arn" {
  type = string
}

variable "reports_table_arn" {
  type = string
}

variable "reports_settlement_index" {
  type = string
}

variable "decisions_table_arn" {
  type = string
}

variable "case_documents_table_arn" {
  type = string
}

variable "report_queue_arn" {
  type = string
}

variable "secret_parameter_arns" {
  type = map(string)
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

variable "log_retention_days" {
  type = number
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

variable "case_documents_subprefix" {
  type    = string
  default = "case-documents/"

  validation {
    condition     = can(regex("^[^*?]+/$", var.case_documents_subprefix))
    error_message = "case_documents_subprefix must end with a slash and contain no wildcards."
  }
}

variable "anthropic_secret_key" {
  type    = string
  default = "anthropic"
}

variable "worker_secret_keys" {
  type    = set(string)
  default = ["anthropic", "croma"]
}

variable "published_data_bucket_arn" {
  type = string
}

variable "published_data_prefix" {
  type    = string
  default = "data/"

  validation {
    condition     = can(regex("^[^*?]+/$", var.published_data_prefix))
    error_message = "published_data_prefix must end with a slash and contain no wildcards."
  }
}

variable "api_secret_keys" {
  type    = set(string)
  default = []
}

variable "case_document_queue_arn" {
  type = string
}

variable "document_extractor_secret_keys" {
  type    = set(string)
  default = ["anthropic"]
}

variable "case_document_clean_object" {
  type    = string
  default = "clean.txt"

  validation {
    condition     = can(regex("^[^*?/]+$", var.case_document_clean_object))
    error_message = "case_document_clean_object must be a plain file name without wildcards or slashes."
  }
}
