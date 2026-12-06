variable "name" {
  type = string
}

variable "kms_rotation_period_days" {
  type    = number
  default = 365
}

variable "kms_deletion_window_days" {
  type    = number
  default = 7
}

variable "artifacts_force_destroy" {
  type    = bool
  default = false
}

variable "artifacts_noncurrent_version_retention_days" {
  type    = number
  default = 90
}

variable "artifacts_incomplete_upload_retention_days" {
  type    = number
  default = 7
}

variable "table_deletion_protection_enabled" {
  type    = bool
  default = false
}

variable "table_recovery_period_days" {
  type    = number
  default = 35
}

variable "worker_timeout_seconds" {
  type    = number
  default = 900
}

variable "queue_visibility_timeout_multiplier" {
  type    = number
  default = 6

  validation {
    condition     = var.queue_visibility_timeout_multiplier >= 6
    error_message = "queue_visibility_timeout_multiplier must be at least 6."
  }
}

variable "queue_retention_seconds" {
  type    = number
  default = 345600
}

variable "dead_letter_retention_seconds" {
  type    = number
  default = 1209600
}

variable "queue_receive_wait_seconds" {
  type    = number
  default = 20
}

variable "queue_data_key_reuse_seconds" {
  type    = number
  default = 300
}

variable "queue_max_receive_count" {
  type    = number
  default = 5
}

variable "case_documents_prefix" {
  type = string

  validation {
    condition     = can(regex("^[^*?]+/$", var.case_documents_prefix))
    error_message = "case_documents_prefix must end with a slash and contain no wildcards."
  }
}

variable "case_document_original_suffix" {
  type    = string
  default = "/original"
}

variable "case_document_extractor_timeout_seconds" {
  type    = number
  default = 300
}

variable "case_document_queue_max_receive_count" {
  type    = number
  default = 3

  validation {
    condition     = var.case_document_queue_max_receive_count >= 1
    error_message = "case_document_queue_max_receive_count must be at least 1."
  }
}

variable "case_document_queue_visibility_multiplier" {
  type    = number
  default = 2

  validation {
    condition     = var.case_document_queue_visibility_multiplier >= 1
    error_message = "case_document_queue_visibility_multiplier must be at least 1."
  }
}
