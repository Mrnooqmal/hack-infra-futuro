variable "name" {
  type = string
}

variable "project_tag" {
  type = string
}

variable "alert_email" {
  type = string
}

variable "monthly_budget_usd" {
  type = number
}

variable "dead_letter_queue_name" {
  type = string
}

variable "case_document_dead_letter_queue_name" {
  type = string
}

variable "document_extractor_function_name" {
  type = string
}

variable "api_function_name" {
  type = string
}

variable "worker_function_name" {
  type = string
}

variable "api_id" {
  type    = string
  default = null
}

variable "dead_letter_alarm" {
  type = object({
    threshold          = optional(number, 0)
    period_seconds     = optional(number, 60)
    evaluation_periods = optional(number, 1)
  })
  default = {}
}

variable "lambda_errors_alarm" {
  type = object({
    threshold          = optional(number, 0)
    period_seconds     = optional(number, 300)
    evaluation_periods = optional(number, 1)
  })
  default = {}
}

variable "api_server_errors_alarm" {
  type = object({
    threshold          = optional(number, 0)
    period_seconds     = optional(number, 300)
    evaluation_periods = optional(number, 1)
  })
  default = {}
}

variable "budget_actual_threshold_percentages" {
  type    = list(number)
  default = [50, 80, 100]
}

variable "budget_forecasted_threshold_percentages" {
  type    = list(number)
  default = [100]
}

variable "filter_budget_by_project_tag" {
  type    = bool
  default = false
}

variable "project_tag_key" {
  type    = string
  default = "project"
}
