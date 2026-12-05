variable "name" {
  type = string
}

variable "api_endpoint" {
  type    = string
  default = null
}

variable "price_class" {
  type    = string
  default = "PriceClass_All"

  validation {
    condition     = contains(["PriceClass_100", "PriceClass_200", "PriceClass_All"], var.price_class)
    error_message = "price_class must be PriceClass_100, PriceClass_200 or PriceClass_All."
  }
}

variable "index_document" {
  type    = string
  default = "index.html"
}

variable "web_force_destroy" {
  type    = bool
  default = false
}

variable "data_cache_ttl_seconds" {
  type    = number
  default = 60

  validation {
    condition     = var.data_cache_ttl_seconds > 0
    error_message = "data_cache_ttl_seconds must be greater than zero."
  }
}

variable "api_origin_read_timeout_seconds" {
  type    = number
  default = 30
}

variable "api_origin_keepalive_timeout_seconds" {
  type    = number
  default = 5
}

variable "function_runtime" {
  type    = string
  default = "cloudfront-js-2.0"
}

variable "hsts_max_age_seconds" {
  type    = number
  default = 31536000
}

variable "frame_option" {
  type    = string
  default = "DENY"
}

variable "referrer_policy" {
  type    = string
  default = "strict-origin-when-cross-origin"
}
